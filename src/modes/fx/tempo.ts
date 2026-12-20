import { tapTempo } from "./effects";

// Beat clock shared by the stage and the tap button; a tap also lines the beat up with the band.
let phase0 = performance.now();
let taps: number[] = [];

export const beatAt = (now: number, bpm: number) => ((now - phase0) / 60000) * bpm;

/** Register a tap; returns a new BPM once there are two or more recent taps. */
export function tap(now = performance.now()): number | null {
  if (taps.length && now - taps[taps.length - 1] > 2000) taps = []; // a pause starts a fresh count
  taps.push(now);
  phase0 = now;
  return tapTempo(taps);
}
