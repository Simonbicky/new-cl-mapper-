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

/** The most flashes in a second that's safe for most people (WCAG 2.3.1). */
export const MAX_FLASHES = 3;
const FLASHES = new Set<EffectId>(["strobe", "pulse", "checker", "lightning", "glitch"]);
/** Keeps flashing effects to the limit. They drop to half speed, and half again if need be, so they stay on the beat. */
export function safeFlash(e: Effect, bpm: number): Effect {
  if (!FLASHES.has(e.id)) return e;
  let speed = e.speed; while ((speed * bpm) / 60 > MAX_FLASHES) speed /= 2;
  return speed === e.speed ? e : { ...e, speed };
}

export const compositeFor = (b: Blend | undefined): GlobalCompositeOperation =>
  b === "add" ? "lighter" : b === "multiply" ? "multiply" : b === "normal" ? "source-over" : "screen";

export const EFFECTS: { id: EffectId; label: string; group: string; tip: string; /** What it starts with. */ color?: string }[] = [
  { id: "wash", label: "Colour wash", group: "Colour", tip: "A steady fill of one colour." },
  { id: "breathe", label: "Breathe", group: "Colour", tip: "The colour slowly fades up and down, every 4 beats." },
  { id: "rainbow", label: "Rainbow", group: "Colour", tip: "A moving rainbow across the shape." },
  { id: "sweep", label: "Sweep", group: "Colour", tip: "A band of colour sweeps across." },
  { id: "plasma", label: "Plasma", group: "Colour", tip: "Swirling liquid colour, built from the colour you pick." },
  { id: "pulse", label: "Pulse", group: "Beat", tip: "Flashes on every beat, then fades." },
  { id: "strobe", label: "Strobe", group: "Beat", tip: "Sharp flashes. Some people are sensitive to strobes, so it never goes faster than 3 flashes a second, whatever the speed." },
  { id: "chase", label: "Chase", group: "Beat", tip: "Shapes light up one after another, in turn." },
  { id: "lightning", label: "Lightning", group: "Beat", tip: "Random lightning strikes with a flash." },
  { id: "spotlight", label: "Spotlight", group: "Light", tip: "A soft round light that wanders around the shape." },
  { id: "scanner", label: "Scanner beams", group: "Light", tip: "Two moving-head beams fanning up from the bottom." },
  { id: "outline", label: "Edge glow", group: "Light", tip: "A glowing line traced round the edge, with a light running round it. Great on real picture frames." },
  { id: "lasers", label: "Lasers", group: "Light", tip: "Two fans of laser beams from the bottom corners.", color: "#39ff6a" },
  { id: "disco", label: "Disco ball", group: "Light", tip: "Spots from a mirror ball sliding round the room.", color: "#ffe3a3" },
  { id: "candle", label: "Candle", group: "Light", tip: "One warm, flickering candle flame. Lovely in a small frame.", color: "#ff8a2e" },
  { id: "stripes", label: "Stripes", group: "Pattern", tip: "Diagonal stripes sliding across." },
  { id: "checker", label: "Checkerboard", group: "Pattern", tip: "Squares that swap on every beat." },
  { id: "spiral", label: "Spiral", group: "Pattern", tip: "A turning hypnotic spiral." },
  { id: "tunnel", label: "Tunnel", group: "Pattern", tip: "Rings flying out from the middle." },
  { id: "ripple", label: "Ripples", group: "Pattern", tip: "Rings spreading like drops on water." },
  { id: "kaleido", label: "Kaleidoscope", group: "Pattern", tip: "Turning mirrored shapes in lots of colours.", color: "#ff6ad5" },
  { id: "vortex", label: "Vortex", group: "Pattern", tip: "Points of light swirling into the middle.", color: "#8e6bff" },
  { id: "hex", label: "Hex grid", group: "Pattern", tip: "Honeycomb tiles lighting up in waves.", color: "#00e5ff" },
  { id: "matrix", label: "Code rain", group: "Pattern", tip: "Columns of falling characters.", color: "#39ff6a" },
  { id: "fire", label: "Fire", group: "Nature", tip: "Flickering flames from the bottom.", color: "#ff7a2e" },
  { id: "smoke", label: "Smoke", group: "Nature", tip: "Soft drifting smoke, rising slowly. Lovely for ghosts." },
  { id: "snow", label: "Snow", group: "Nature", tip: "Falling snowflakes." },
  { id: "rain", label: "Rain", group: "Nature", tip: "Falling rain streaks." },
  { id: "bubbles", label: "Bubbles", group: "Nature", tip: "Bubbles rising up." },
  { id: "starfield", label: "Starfield", group: "Nature", tip: "Flying through stars." },
  { id: "aurora", label: "Northern lights", group: "Nature", tip: "Soft curtains of light drifting across.", color: "#46e08a" },
  { id: "water", label: "Water light", group: "Nature", tip: "Light rippling on the bottom of a pool.", color: "#3ec8ff" },
  { id: "fireflies", label: "Fireflies", group: "Nature", tip: "Small lights wandering and glowing in the dark.", color: "#ffe98a" },
  { id: "embers", label: "Embers", group: "Nature", tip: "Sparks floating up from a fire.", color: "#ff7a2e" },
  { id: "lava", label: "Lava lamp", group: "Nature", tip: "Slow, glowing blobs rising and sinking.", color: "#ff5a1f" },
  { id: "petals", label: "Falling petals", group: "Nature", tip: "Petals drifting down. Good for weddings.", color: "#ff9fbb" },
  { id: "meteors", label: "Shooting stars", group: "Nature", tip: "A night sky with shooting stars.", color: "#8fb8ff" },
  { id: "sparkle", label: "Sparkle", group: "Party", tip: "Twinkling points of light." },
  { id: "confetti", label: "Confetti", group: "Party", tip: "Coloured confetti falling. Ignores the colour you pick." },
  { id: "glitch", label: "Glitch", group: "Party", tip: "Digital glitch bars." },
  { id: "fireworks", label: "Fireworks", group: "Party", tip: "Rockets going up and bursting.", color: "#ff7a9c" },
  { id: "hearts", label: "Hearts", group: "Party", tip: "Hearts floating up, beating in time.", color: "#ff4d7d" },
  { id: "wisps", label: "Little ghosts", group: "Ghosts", tip: "Small ghosts drifting up and fading away.", color: "#dff2ff" },
  { id: "eyes", label: "Watching eyes", group: "Ghosts", tip: "Pairs of eyes that open, look around and blink.", color: "#ffd23e" },
  { id: "bats", label: "Bats", group: "Ghosts", tip: "Bats flapping across.", color: "#a99bd6" },
  { id: "static", label: "TV static", group: "Ghosts", tip: "An old television with no signal.", color: "#dfe8ff" },
  { id: "facet", label: "Box colour", group: "Boxes", tip: "A solid colour with light moving round it. On a 3D box each side is lit its own way.", color: "#ff3b6b" },
  { id: "trace", label: "White outline", group: "Boxes", tip: "The edge draws itself on, holds, then runs off again. Put it on top of a box colour.", color: "#ffffff" },
  { id: "hollow", label: "Hollow box", group: "Boxes", tip: "Makes a flat side look like an open box you can see into.", color: "#3e7bff" },
  { id: "blocks", label: "Moving blocks", group: "Boxes", tip: "A wall of blocks pushing in and out, with real shadows.", color: "#4aa8ff" },
  { id: "lines", label: "Light lines", group: "Boxes", tip: "Bars of light running across, changing direction every 8 beats.", color: "#ffffff" },
  { id: "touch", label: "Touch light", group: "Sensory", tip: "Soft light blooms wherever someone touches, then slowly fades. Touch the remote's pad, or the picture itself in Perform.", color: "#5ec8ff" },
  { id: "band", label: "Wedding look", group: "Band", tip: "One of the looks from the Band page, running across every backdrop.", color: "#f5b04c" },
  { id: "words", label: "Wedding words", group: "Band", tip: "Words from the Band page, over whatever is under them.", color: "#ffffff" },
  { id: "koi", label: "Koi pond", group: "Sensory", tip: "Koi swimming under lily pads. They come over to a hand.", color: "#ff7436" },
  { id: "garden", label: "Glow garden", group: "Sensory", tip: "Glowing flowers that grow where someone touches, then fold up again.", color: "#ff6fae" },
  { id: "meadow", label: "Firefly meadow", group: "Sensory", tip: "A meadow at night. The fireflies gather round a hand.", color: "#ffc65c" },
  { id: "silk", label: "Silk", group: "Sensory", tip: "Hundreds of fine threads of light flowing together, curling round a hand.", color: "#4f8dff" },
  { id: "lanterns", label: "Sky lanterns", group: "Sensory", tip: "Paper lanterns rising over a lake. A touch lets another one go.", color: "#ff9d45" },
  { id: "bubbletube", label: "Bubble tubes", group: "Sensory", tip: "Tall tubes of slowly rising bubbles that change colour.", color: "#3fa9ff" },
  { id: "jelly", label: "Jellyfish", group: "Sensory", tip: "Glowing jellyfish drifting in deep water.", color: "#6f9bff" },
  { id: "fibre", label: "Light strands", group: "Sensory", tip: "A hanging curtain of fine light, like a fibre optic waterfall.", color: "#8f7bff" },
  { id: "oil", label: "Oil wheel", group: "Sensory", tip: "Big soft shapes of colour sliding through each other.", color: "#e0468f" },
  { id: "swing", label: "Pendulums", group: "Sensory", tip: "A row of balls swinging in and out of step. The same pattern comes back every 90 seconds.", color: "#4fd1c5" },
  { id: "clouds", label: "Soft clouds", group: "Sensory", tip: "Clouds moving slowly across.", color: "#7fb2e5" },
  { id: "drift", label: "Slow colour", group: "Sensory", tip: "Two colours easing into each other. The quietest of them all.", color: "#4c7dff" },
  { id: "breath", label: "Breathing circle", group: "Sensory", tip: "Grows for 4 seconds and settles for 6, for anyone who wants to breathe along.", color: "#62d0c0" },
  { id: "burst", label: "Drum burst", group: "Band", tip: "Rings and sparks thrown out from behind the drummer on each kick. Needs the mic or MIDI to hear the kicks; otherwise it goes by the tempo.", color: "#f5b04c" },
  { id: "dance", label: "Dancefloor", group: "Band", tip: "Whoever is moving in front of this device's camera, as glowing shapes. Point the camera at the dancefloor, not at the projection.", color: "#4aa8ff" },
  { id: "bars", label: "EQ bars", group: "Sound", tip: "Bars that bounce with the music (tap the mic first)." },
  { id: "scope", label: "Sound wave", group: "Sound", tip: "A glowing wave that grows with the music (tap the mic first).", color: "#00e5ff" },
  { id: "text", label: "Text", group: "Content", tip: "Your own words: scrolling, waving, typing out and more, in ten fonts." },
  { id: "media", label: "Video / photo", group: "Content", tip: "A clip or photo as part of the effect stack." },
];
/** Shown first when picking one. */
export const POPULAR: EffectId[] = ["plasma", "fire", "aurora", "water", "starfield", "fireworks", "confetti", "sparkle", "lasers", "disco", "smoke", "hearts", "outline", "trace", "text", "bars"];
/** Close to another effect, so no longer offered. Shows that use them still play them. */
export const RETIRED = new Set<EffectId>(["fireflies"]);
/** What an effect starts as. Never the amber of the app's own buttons and corner dots, which would get lost on it. */
export const START = "#4aa8ff";
export const startColour = (id: EffectId) => EFFECTS.find((x) => x.id === id)?.color ?? (id === "snow" || id === "starfield" || id === "sparkle" ? "#ffffff" : START);

export const makeEffect = (id: EffectId, color = "#f5b04c", extra: Partial<Effect> = {}): Effect =>
  ({ id, color, speed: 1, intensity: id === "wash" ? 0.6 : 1, text: id === "text" ? "Your text" : undefined, react: id === "bars" || id === "scope", blend: id === "media" ? "normal" : undefined, ...extra });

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
