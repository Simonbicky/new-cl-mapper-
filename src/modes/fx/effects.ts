import { uid, type Effect, type EffectId, type FxShape, type FxState, type Pt } from "../../store/session";

const frac = (v: number) => v - Math.floor(v);

/** BPM from the last four taps (ms timestamps), or null with fewer than two. */
export function tapTempo(times: number[]): number | null {
  const t = times.slice(-4);
  if (t.length < 2) return null;
  return Math.round(60000 / ((t[t.length - 1] - t[0]) / (t.length - 1)));
}

/** 0–1 strength of an effect at a beat position; index is the shape's place in a chase. */
export function effectAlpha(e: Effect, beat: number, index: number): number {
  const b = beat * e.speed;
  switch (e.id) {
    case "strobe": return frac(b) < 0.25 ? e.intensity : 0; // one flash a beat; raise speed for faster
    case "pulse": return e.intensity * Math.exp(-4 * frac(b));
    case "chase": return Math.floor(b) % 4 === index % 4 ? e.intensity : 0;
    default: return e.intensity; // wash, sweep, sparkle, text: shape drawn in the painter
  }
}

export const EFFECTS: { id: EffectId; label: string }[] = [
  { id: "wash", label: "Colour wash" }, { id: "pulse", label: "Pulse" }, { id: "strobe", label: "Strobe" },
  { id: "chase", label: "Chase" }, { id: "sweep", label: "Sweep" }, { id: "sparkle", label: "Sparkle" }, { id: "text", label: "Text" },
];
export const makeEffect = (id: EffectId, color = "#f5b04c"): Effect => ({ id, color, speed: 1, intensity: id === "wash" ? 0.6 : 1, text: id === "text" ? "VERTIGO" : undefined });

const box = (x: number, y: number, w: number, h: number): Pt[] => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
const shape = (points: Pt[], effects: Effect[]): FxShape => ({ id: uid(), points, effects });

/** Starter shapes over a front-on stage photo: backdrop, drum kit, two amps, floor. */
export function livebandPreset(): FxState {
  return {
    bpm: 120,
    shapes: [
      shape(box(0.08, 0.12, 0.84, 0.36), [makeEffect("sweep", "#3e63dd"), makeEffect("text", "#ffffff")]),
      shape(box(0.36, 0.48, 0.28, 0.2), [makeEffect("pulse", "#f5b04c")]),
      shape(box(0.1, 0.55, 0.16, 0.18), [makeEffect("chase", "#e5484d")]),
      shape(box(0.74, 0.55, 0.16, 0.18), [{ ...makeEffect("chase", "#e5484d") }]),
      shape([{ x: 0.02, y: 0.78 }, { x: 0.98, y: 0.78 }, { x: 0.9, y: 0.95 }, { x: 0.1, y: 0.95 }], [makeEffect("sparkle", "#ffffff"), makeEffect("wash", "#8e4ec6")]),
    ],
  };
}
