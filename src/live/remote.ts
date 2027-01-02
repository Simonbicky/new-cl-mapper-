// Phone remote: another phone (anywhere with internet) controls the device running the show.
// Peers find each other through PeerJS's free relay; after that only tiny control messages are sent,
// never the media.
import type { LookId, Sensory, Session } from "../store/session";
import type { RoomId } from "./sensory";
import type { PadId } from "./pads";
import Peer, { type DataConnection } from "peerjs";

const PREFIX = "treeframes-v1-";
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I mix-ups
export const newCode = () => Array.from({ length: 5 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join("");
export const remoteLink = (code: string) => `${location.origin}${location.pathname}#remote=${code}`;

export type RemoteState = { name: string; cues: string[]; idx: number; blackout: boolean; brightness: number; performing: boolean; timed?: "on" | "held"; look?: LookId; clip?: string; card?: string; cards?: { id: string; words: string }[]; breakEnd?: number; bpm?: number; sensory?: Sensory; scenes?: { id: string; name: string }[]; playing?: string };
export type RemoteCmd =
  | { cmd: "go" } | { cmd: "back" } | { cmd: "stop" } | { cmd: "hold" } | { cmd: "scene"; id: string | null } | { cmd: "cue"; idx: number }
  | { cmd: "blackout"; on: boolean } | { cmd: "bright"; v: number } | { cmd: "perform"; on: boolean }
  | { cmd: "edit"; from: string; n: number; edits: Edits } | { cmd: "undo" } | { cmd: "redo" } | { cmd: "hello-edit" } | { cmd: "library" }
  | { cmd: "pad"; id: PadId; on: boolean } | { cmd: "look"; id: LookId } | { cmd: "clip"; id: string } | { cmd: "card"; id: string | null } | { cmd: "say"; words: string }
  /** bpm is worked out on the remote, so a slow connection can't bend it. */ | { cmd: "tap"; bpm?: number } | { cmd: "break"; mins: number | null }
  | { cmd: "comfort"; p: Partial<Sensory> } | { cmd: "room"; id: RoomId } | { cmd: "quiet"; on: boolean } | { cmd: "touch"; x: number; y: number; id?: string; on?: boolean } | { cmd: "hum"; v: number }
  | { cmd: "add"; req: string; name: string; type: string; ghost: boolean; data: ArrayBuffer };
/** The parts of a show a remote may change. */
export type Edits = Partial<Pick<Session, "frames" | "fx" | "snap" | "loopAll" | "loops" | "output" | "mode" | "band" | "sensory">>;
const EDITABLE = ["frames", "fx", "snap", "loopAll", "loops", "output", "mode", "band", "sensory"] as const;
/** Everything the remote needs to draw and edit the map. seen: the last change it holds from each remote. aspect: the shape of the picture being projected. */
export type EditState = { kind: "edit"; edits: Edits; aspect: number; seen: Record<string, number>; canUndo: boolean; canRedo: boolean };
/** A library item as the remote sees it: a small still, never the file. */
export type Away = { id: string; name: string; kind: "video" | "image" | "audio"; ghost?: boolean; thumb: string };
export type HostMsg = EditState | { kind: "library"; items: Away[] } | { kind: "added"; req: string; item?: Away; error?: string };
export const editsOf = (s: Session): Edits => ({ frames: s.frames, fx: s.fx, snap: s.snap, loopAll: s.loopAll, loops: s.loops, output: s.output, mode: s.mode, band: s.band, sensory: s.sensory });
/** Only the allowed parts, and only if they look right: this arrives from another device. */
export function safeEdits(p: unknown): Edits {
  const out: Record<string, unknown> = {};
  if (!p || typeof p !== "object") return {};
  for (const k of EDITABLE) if (k in p) out[k] = (p as Record<string, unknown>)[k];
  if ("frames" in out && !Array.isArray((out.frames as { surfaces?: unknown } | undefined)?.surfaces)) delete out.frames;
  if ("fx" in out && !Array.isArray((out.fx as { shapes?: unknown } | undefined)?.shapes)) delete out.fx;
  for (const k of ["band", "sensory"]) if (k in out && (!out[k] || typeof out[k] !== "object" || Array.isArray(out[k]))) delete out[k];
  if ("mode" in out && out.mode !== "frames") delete out.mode;
  return out as Edits;
}
export type HostStatus = { state: "starting" | "ready" | "error"; remotes: number; message?: string };

export function startHost(code: string, onCmd: (c: RemoteCmd) => void, onStatus: (s: HostStatus) => void) {
  const conns = new Set<DataConnection>();
  let last: RemoteState | null = null;
  const peer = new Peer(PREFIX + code);
  const status = (state: HostStatus["state"], message?: string) => onStatus({ state, remotes: conns.size, message });
  status("starting");
  peer.on("open", () => status("ready"));
  peer.on("connection", (c) => {
    c.on("open", () => { conns.add(c); status("ready"); if (last) c.send(last); });
    c.on("data", (d) => { try { onCmd((typeof d === "string" ? JSON.parse(d) : d) as RemoteCmd); } catch { /* not one of ours */ } });
    c.on("close", () => { conns.delete(c); status("ready"); });
  });
  peer.on("disconnected", () => { try { peer.reconnect(); } catch { /* destroyed */ } });
  peer.on("error", (e) => status("error", e.type === "unavailable-id" ? "That code is in use — make a new one." : e.type === "network" || e.type === "server-error" ? "No internet — the remote needs both phones online." : e.message));
  return {
    /** To every remote that has its editor open. */
    tell(m: HostMsg) { const t = JSON.stringify(m); conns.forEach((c) => c.open && c.send(t)); },
    broadcast(s: RemoteState) { last = s; conns.forEach((c) => c.open && c.send(s)); },
    stop() { conns.forEach((c) => c.close()); peer.destroy(); },
  };
}

export function connectRemote(code: string, onState: (s: RemoteState) => void, onStatus: (s: "connecting" | "connected" | "lost" | "error", msg?: string) => void, onMsg?: (m: HostMsg) => void) {
  const peer = new Peer();
  let conn: DataConnection | null = null;
  onStatus("connecting");
  peer.on("open", () => {
    conn = peer.connect(PREFIX + code.toUpperCase(), { reliable: true });
    conn.on("open", () => onStatus("connected"));
    conn.on("data", (d) => { if (typeof d === "string") onMsg?.(JSON.parse(d) as HostMsg); else onState(d as RemoteState); });
    conn.on("close", () => onStatus("lost"));
  });
  peer.on("error", (e) => onStatus("error", e.type === "peer-unavailable" ? "Can't find that show. Check the code, and that the remote is switched on there." : e.message));
  return { send(c: RemoteCmd) { conn?.open && conn.send(c.cmd === "edit" ? JSON.stringify(c) : c); }, stop() { peer.destroy(); } };
}
