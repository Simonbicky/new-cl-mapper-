// Messages between the control window and an output window on the same device (e.g. a laptop with the
// projector as a second screen), plus a local signal for cue fades.
import type { Session } from "../store/session";

export type BusMsg = { type: "session"; session: Session } | { type: "fade"; ms: number } | { type: "hello" } | { type: "restart" }
  /** From the projector window: still here, and closing. */
  | { type: "alive"; aspect?: number } | { type: "bye" } | { type: "close" }
  /** What the mic hears, as only the editing window has it. */
  | { type: "sound"; on: boolean; level: number; bands: number[] };
const ch: BroadcastChannel | null = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("tree-frames-demo") : null;
const local = new Set<(m: BusMsg) => void>();

export function send(m: BusMsg) { ch?.postMessage(m); local.forEach((f) => f(m)); }
export function listen(f: (m: BusMsg) => void) {
  const h = (e: MessageEvent<BusMsg>) => f(e.data);
  ch?.addEventListener("message", h); local.add(f);
  return () => { ch?.removeEventListener("message", h); local.delete(f); };
}
/** Only to other windows (not this one). */
export function post(m: BusMsg) { ch?.postMessage(m); }
