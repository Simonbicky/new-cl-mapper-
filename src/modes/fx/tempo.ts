import { listen, post } from "../../live/bus";
import { tapTempo } from "./effects";

// Beat clock shared by the stage and the tap button; a tap also lines the beat up with the band.
let phase0 = performance.now();
let taps: number[] = [];

export const beatAt = (now: number, bpm: number) => ((now - phase0) / 60000) * bpm;

/** Put the beat here, in this window and the projector's: each window has a clock of its own. */
export function lineUp(now = performance.now()) { phase0 = now; post({ type: "beat", ago: 0 }); }
export const tellBeat = () => post({ type: "beat", ago: performance.now() - phase0 });
if (typeof window !== "undefined") listen((m) => { if (m.type === "beat") phase0 = performance.now() - m.ago; });

/** Register a tap; returns a new BPM once there are two or more recent taps. */
export function tap(now = performance.now()): number | null {
  if (taps.length && now - taps[taps.length - 1] > 2000) taps = []; // a pause starts a fresh count
  taps.push(now);
  lineUp(now);
  return tapTempo(taps);
}
