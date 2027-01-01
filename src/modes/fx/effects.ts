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
    case "breathe": return e.intensity * (0.5 - 0.5 * Math.cos((b * Math.PI) / 2)) * s; // one slow fade in and out every 4 beats
    default: return e.intensity * s; // the rest draw their own movement in the painter
  }
}

export const compositeFor = (b: Blend | undefined): GlobalCompositeOperation =>
  b === "add" ? "lighter" : b === "multiply" ? "multiply" : b === "normal" ? "source-over" : "screen";

export const EFFECTS: { id: EffectId; label: string; group: string; tip: string }[] = [
  { id: "wash", label: "Colour wash", group: "Colour", tip: "A steady fill of one colour." },
  { id: "breathe", label: "Breathe", group: "Colour", tip: "The colour slowly fades up and down, every 4 beats." },
  { id: "rainbow", label: "Rainbow", group: "Colour", tip: "A moving rainbow across the shape." },
  { id: "sweep", label: "Sweep", group: "Colour", tip: "A band of colour sweeps across." },
  { id: "plasma", label: "Plasma", group: "Colour", tip: "Swirling liquid colour, built from the colour you pick." },
  { id: "pulse", label: "Pulse", group: "Beat", tip: "Flashes on every beat, then fades." },
  { id: "strobe", label: "Strobe", group: "Beat", tip: "Sharp flashes. Use carefully: some people are sensitive to strobes." },
  { id: "chase", label: "Chase", group: "Beat", tip: "Shapes light up one after another, in turn." },
  { id: "lightning", label: "Lightning", group: "Beat", tip: "Random lightning strikes with a flash." },
  { id: "spotlight", label: "Spotlight", group: "Light", tip: "A soft round light that wanders around the shape." },
  { id: "scanner", label: "Scanner beams", group: "Light", tip: "Two moving-head beams fanning up from the bottom." },
  { id: "outline", label: "Edge glow", group: "Light", tip: "A glowing line traced round the edge, with a light running round it. Great on real picture frames." },
  { id: "stripes", label: "Stripes", group: "Pattern", tip: "Diagonal stripes sliding across." },
  { id: "checker", label: "Checkerboard", group: "Pattern", tip: "Squares that swap on every beat." },
  { id: "spiral", label: "Spiral", group: "Pattern", tip: "A turning hypnotic spiral." },
  { id: "tunnel", label: "Tunnel", group: "Pattern", tip: "Rings flying out from the middle." },
  { id: "ripple", label: "Ripples", group: "Pattern", tip: "Rings spreading like drops on water." },
  { id: "fire", label: "Fire", group: "Nature", tip: "Flickering flames from the bottom." },
  { id: "smoke", label: "Smoke", group: "Nature", tip: "Soft drifting smoke, rising slowly. Lovely for ghosts." },
  { id: "snow", label: "Snow", group: "Nature", tip: "Falling snowflakes." },
  { id: "rain", label: "Rain", group: "Nature", tip: "Falling rain streaks." },
  { id: "bubbles", label: "Bubbles", group: "Nature", tip: "Bubbles rising up." },
  { id: "starfield", label: "Starfield", group: "Nature", tip: "Flying through stars." },
  { id: "sparkle", label: "Sparkle", group: "Party", tip: "Twinkling points of light." },
  { id: "confetti", label: "Confetti", group: "Party", tip: "Coloured confetti falling. Ignores the colour you pick." },
  { id: "glitch", label: "Glitch", group: "Party", tip: "Digital glitch bars." },
  { id: "bars", label: "EQ bars", group: "Sound", tip: "Bars that bounce with the music (tap the mic first)." },
  { id: "text", label: "Text", group: "Content", tip: "Your own words: scrolling, waving, typing out and more, in ten fonts." },
  { id: "media", label: "Video / photo", group: "Content", tip: "A clip or photo as part of the effect stack." },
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
