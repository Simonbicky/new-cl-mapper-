// A plain live camera picture for the backdrop (the live ghost in live.ts is separate: it cuts people out).
type Status = "off" | "starting" | "on" | "error";
export type Cam = { id: string; name: string };
const KEY = "tf-webcam"; // which camera, and mirroring, belong to this device rather than to a show
const load = (): { id?: string; mirror: boolean } => { try { return { mirror: false, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { mirror: false }; } };

type Cams = { status: Status; message: string; stream: MediaStream | null; cams: Cam[]; id?: string; mirror: boolean };
let state: Cams = { status: "off", message: "", stream: null, cams: [], ...load() };
const listeners = new Set<() => void>();
const set = (p: Partial<Cams>) => { state = { ...state, ...p }; listeners.forEach((f) => f()); };
export const webcam = () => state;
export const onWebcam = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ id: state.id, mirror: state.mirror })); } catch { /* only forgets the choice */ } };

export const cameraMessage = (name: string) =>
  name === "NotAllowedError" || name === "SecurityError" ? "Camera blocked. Allow it for this site in your browser's settings, then try again."
  : name === "NotFoundError" || name === "OverconstrainedError" ? "No camera found. Plug one in, then try again."
  : name === "NotReadableError" ? "Another app is using the camera. Close it, then try again."
  : "Couldn't start the camera. Try again.";

let users = 0, timer = 0, ask = 0;
const drop = (s: MediaStream | null) => s?.getTracks().forEach((t) => { t.onended = null; t.stop(); });

export async function startWebcam(id = state.id) {
  const mine = ++ask; // only the latest request counts
  drop(state.stream);
  set({ status: "starting", message: "Starting camera…", stream: null });
  const size = { width: { ideal: 1920 }, height: { ideal: 1080 } };
  const open = (video: MediaTrackConstraints) => navigator.mediaDevices.getUserMedia({ video, audio: false });
  try {
    let stream: MediaStream;
    try { stream = await open(id ? { ...size, deviceId: { exact: id } } : { ...size, facingMode: { ideal: "environment" } }); }
    catch (e) { // the saved camera has been unplugged: use whichever there is
      if (!id || !["NotFoundError", "OverconstrainedError"].includes((e as Error).name)) throw e;
      stream = await open(size);
    }
    if (mine !== ask) return drop(stream);
    const track = stream.getVideoTracks()[0];
    track.onended = () => set({ status: "error", message: "The camera stopped. Try again.", stream: null });
    set({ status: "on", message: "", stream, id: track.getSettings().deviceId ?? id });
    keep();
    const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput"); // names only come once allowed
    if (mine === ask) set({ cams: all.map((d, i) => ({ id: d.deviceId, name: d.label || `Camera ${i + 1}` })) });
  } catch (e) { if (mine === ask) set({ status: "error", message: cameraMessage((e as Error)?.name), stream: null }); }
}
export function stopWebcam() { ask++; drop(state.stream); set({ status: "off", message: "", stream: null }); }
export function setMirror(mirror: boolean) { set({ mirror }); keep(); }

/** The camera runs only while something is showing it. The short wait avoids a restart when going in and out of Perform. */
export function holdCamera() { users++; clearTimeout(timer); return () => { users = Math.max(0, users - 1); if (!users) timer = window.setTimeout(stopWebcam, 1500); }; }
