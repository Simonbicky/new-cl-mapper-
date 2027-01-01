// A plain live camera picture for the backdrop (the live ghost in live.ts is separate: it cuts people out).
type Status = "off" | "starting" | "on" | "error";
export type Cam = { id: string; name: string };
export type Facing = "user" | "environment";
/** A phone or tablet, with a front and a back camera. */
export const isPhone = () => typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
const KEY = "tfdemo-webcam"; // which camera, and mirroring, belong to this device rather than to a show
const load = (): { pick?: string; facing?: Facing; mirror: boolean } => { try { return { mirror: false, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { mirror: false }; } };

type Cams = { status: Status; message: string; stream: MediaStream | null; cams: Cam[]; mirror: boolean;
  /** The camera in use. */ id?: string;
  /** One chosen by name, which beats front/back. */ pick?: string;
  facing?: Facing };
let state: Cams = { status: "off", message: "", stream: null, cams: [], ...load() };
const listeners = new Set<() => void>();
const set = (p: Partial<Cams>) => { state = { ...state, ...p }; listeners.forEach((f) => f()); };
export const webcam = () => state;
export const onWebcam = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ pick: state.pick, facing: state.facing, mirror: state.mirror })); } catch { /* only forgets the choice */ } };

export const cameraMessage = (name: string) =>
  name === "NotAllowedError" || name === "SecurityError" ? "Camera blocked. Allow it for this site in your browser's settings, then try again."
  : name === "NotFoundError" || name === "OverconstrainedError" ? "No camera found. Plug one in, then try again."
  : name === "NotReadableError" ? "Another app is using the camera. Close it, then try again."
  : "Couldn't start the camera. Try again.";

/** The camera facing you, going by its name. Macs don't say which way a camera points, and may offer a nearby iPhone as well. */
export const frontIn = (cams: Cam[]) => cams.find((c) => /front|facetime|built-?in|integrated|internal/i.test(c.name) && !/back|rear|desk view/i.test(c.name));
/** Phones start on the back camera (to see the wall), laptops on the one facing you. */
export const facingNow = (): Facing => state.facing ?? (isPhone() ? "environment" : "user");

let users = 0, timer = 0, ask = 0;
export const drop = (s: MediaStream | null) => s?.getTracks().forEach((t) => { t.onended = null; t.stop(); });

const listCams = async (): Promise<Cam[]> => (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput").map((d, i) => ({ id: d.deviceId, name: d.label || `Camera ${i + 1}` }));

/** Open one camera: a named one if it's still there, otherwise by which way it faces. Used by everything that needs a camera. */
export async function openCamera({ pick, facing, size = { width: { ideal: 1920 }, height: { ideal: 1080 } } }: { pick?: string; facing: Facing; size?: MediaTrackConstraints }): Promise<{ stream: MediaStream; cams: Cam[]; id?: string }> {
  const open = (video: MediaTrackConstraints) => navigator.mediaDevices.getUserMedia({ video: { ...size, ...video }, audio: false });
  const byFacing = () => open({ facingMode: { ideal: facing } });
  let stream: MediaStream | null = null;
  try {
    if (pick) {
      try { stream = await open({ deviceId: { exact: pick } }); }
      catch (e) { if (!["NotFoundError", "OverconstrainedError"].includes((e as Error).name)) throw e; } // unplugged, or the browser renamed it
    }
    const picked = !!stream;
    stream ??= await byFacing();
    let cams = await listCams(); // names only come once allowed
    const now = stream.getVideoTracks()[0].getSettings(), front = frontIn(cams);
    if (!picked && facing === "user" && now.facingMode !== "user" && front && front.id !== now.deviceId) {
      drop(stream); stream = null; // the browser gave us another camera: ask for the front one by name
      stream = await open({ deviceId: { exact: front.id } }).catch(byFacing);
      cams = await listCams();
    }
    return { stream, cams, id: stream.getVideoTracks()[0].getSettings().deviceId };
  } catch (e) { drop(stream); throw e; }
}

export async function startWebcam() {
  const mine = ++ask; // only the latest request counts
  drop(state.stream);
  set({ status: "starting", message: "Starting camera…", stream: null });
  try {
    const { stream, cams, id } = await openCamera({ pick: state.pick, facing: facingNow() });
    if (mine !== ask) return drop(stream);
    stream.getVideoTracks()[0].onended = () => set({ status: "error", message: "The camera stopped. Try again.", stream: null });
    set({ status: "on", message: "", stream, cams, id });
  } catch (e) { if (mine === ask) set({ status: "error", message: cameraMessage((e as Error)?.name), stream: null }); }
}
/** Front or back. */
export function setFacing(facing: Facing) { set({ facing, pick: undefined }); keep(); return startWebcam(); }
/** One camera by name. */
export function pickCamera(pick: string) { set({ pick }); keep(); return startWebcam(); }
export function stopWebcam() { ask++; drop(state.stream); set({ status: "off", message: "", stream: null }); }
export function setMirror(mirror: boolean) { set({ mirror }); keep(); }

/** The camera runs only while something is showing it. The short wait avoids a restart when going in and out of Perform. */
export function holdCamera() { users++; clearTimeout(timer); return () => { users = Math.max(0, users - 1); if (!users) timer = window.setTimeout(stopWebcam, 1500); }; }
