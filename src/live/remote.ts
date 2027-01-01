// Phone remote: another phone (anywhere with internet) controls the device running the show.
// Peers find each other through PeerJS's free relay; after that only tiny control messages are sent,
// never the media.
import Peer, { type DataConnection } from "peerjs";

const PREFIX = "treeframes-v1-";
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I mix-ups
export const newCode = () => Array.from({ length: 5 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join("");
export const remoteLink = (code: string) => `${location.origin}${location.pathname}#remote=${code}`;

export type RemoteState = { name: string; cues: string[]; idx: number; blackout: boolean; brightness: number; performing: boolean; timed?: "on" | "held"; scenes?: { id: string; name: string }[]; playing?: string };
export type RemoteCmd =
  | { cmd: "go" } | { cmd: "back" } | { cmd: "stop" } | { cmd: "hold" } | { cmd: "scene"; id: string | null } | { cmd: "cue"; idx: number }
  | { cmd: "blackout"; on: boolean } | { cmd: "bright"; v: number } | { cmd: "perform"; on: boolean };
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
    c.on("data", (d) => onCmd(d as RemoteCmd));
    c.on("close", () => { conns.delete(c); status("ready"); });
  });
  peer.on("disconnected", () => { try { peer.reconnect(); } catch { /* destroyed */ } });
  peer.on("error", (e) => status("error", e.type === "unavailable-id" ? "That code is in use — make a new one." : e.type === "network" || e.type === "server-error" ? "No internet — the remote needs both phones online." : e.message));
  return {
    broadcast(s: RemoteState) { last = s; conns.forEach((c) => c.open && c.send(s)); },
    stop() { conns.forEach((c) => c.close()); peer.destroy(); },
  };
}

export function connectRemote(code: string, onState: (s: RemoteState) => void, onStatus: (s: "connecting" | "connected" | "lost" | "error", msg?: string) => void) {
  const peer = new Peer();
  let conn: DataConnection | null = null;
  onStatus("connecting");
  peer.on("open", () => {
    conn = peer.connect(PREFIX + code.toUpperCase(), { reliable: true });
    conn.on("open", () => onStatus("connected"));
    conn.on("data", (d) => onState(d as RemoteState));
    conn.on("close", () => onStatus("lost"));
  });
  peer.on("error", (e) => onStatus("error", e.type === "peer-unavailable" ? "Can't find that show. Check the code, and that the remote is switched on there." : e.message));
  return { send(c: RemoteCmd) { conn?.open && conn.send(c); }, stop() { peer.destroy(); } };
}
