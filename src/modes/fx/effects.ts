import { uid, type Blend, type Effect, type EffectId, type FxShape, type FxState, type Pt } from "../../store/session";

const frac = (v: number) => v - Math.floor(v);

/** BPM from the last four taps (ms timestamps), or null with fewer than two. */
export function tapTempo(times: number[]): number | null {
  const t = times.slice(-4);
  if (t.length < 2) return null;
  return Math.round(60000 / ((t[t.length - 1] - t[0]) / (t.length - 1)));
}

/** 0–1 strength of an effect at a beat position; index is the shape's place in a chase. */
export function effectAlpha(e: Effect, beat: number, index: number, level = 1): number {
  const b = beat * e.speed, s = e.react ? level : 1;
  switch (e.id) {
    case "strobe": return frac(b) < 0.25 ? e.intensity * s : 0; // one flash a beat; raise speed for faster
    case "pulse": return e.intensity * Math.exp(-4 * frac(b)) * s;
    case "chase": return Math.floor(b) % 4 === index % 4 ? e.intensity * s : 0;
    default: return e.intensity * s; // the rest draw their own movement in the painter
  }
}

export const compositeFor = (b: Blend | undefined): GlobalCompositeOperation =>
  b === "add" ? "lighter" : b === "multiply" ? "multiply" : b === "normal" ? "source-over" : "screen";

export const EFFECTS: { id: EffectId; label: string; group: string }[] = [
  { id: "wash", label: "Colour wash", group: "Colour" }, { id: "rainbow", label: "Rainbow", group: "Colour" }, { id: "sweep", label: "Sweep", group: "Colour" },
  { id: "pulse", label: "Pulse", group: "Beat" }, { id: "strobe", label: "Strobe", group: "Beat" }, { id: "chase", label: "Chase", group: "Beat" },
  { id: "scanner", label: "Scanner beams", group: "Movement" }, { id: "fire", label: "Fire", group: "Movement" }, { id: "sparkle", label: "Sparkle", group: "Movement" }, { id: "glitch", label: "Glitch", group: "Movement" },
  { id: "bars", label: "EQ bars", group: "Sound" },
  { id: "text", label: "Text", group: "Content" }, { id: "media", label: "Video / photo", group: "Content" },
];
export const makeEffect = (id: EffectId, color = "#f5b04c", extra: Partial<Effect> = {}): Effect =>
  ({ id, color, speed: 1, intensity: id === "wash" ? 0.6 : 1, text: id === "text" ? "VERTIGO" : undefined, react: id === "bars", blend: id === "media" ? "normal" : undefined, ...extra });

/** One-tap stacks of effects for common moments in a set. */
export const LOOKS: { name: string; effects: () => Effect[] }[] = [
  { name: "Verse", effects: () => [makeEffect("wash", "#3e63dd", { intensity: 0.45 }), makeEffect("sweep", "#8e4ec6", { speed: 0.5, intensity: 0.6 })] },
  { name: "Chorus hit", effects: () => [makeEffect("rainbow", "#ffffff", { intensity: 0.6 }), makeEffect("pulse", "#ffffff", { react: true }), makeEffect("scanner", "#ffffff")] },
  { name: "Drop strobe", effects: () => [makeEffect("strobe", "#ffffff", { speed: 2 }), makeEffect("glitch", "#e5484d", { react: true })] },
  { name: "Ballad", effects: () => [makeEffect("wash", "#f5b04c", { intensity: 0.35, react: true }), makeEffect("sparkle", "#fff3d6", { speed: 0.5, intensity: 0.7 })] },
  { name: "Rock fire", effects: () => [makeEffect("fire", "#ff5a1f"), makeEffect("pulse", "#e5484d", { react: true, blend: "add" })] },
  { name: "EQ", effects: () => [makeEffect("bars", "#46a758"), makeEffect("wash", "#0b2a1a", { intensity: 0.5, blend: "add" })] },
];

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
