// The wedding night, kept simple: some white backdrops, one look across all of them, and words on top.
// A look and its words live in each backdrop's own content, so cues, undo and the projector window all carry them.
import { makeEffect } from "../modes/fx/effects";
import { makeSurface, rect } from "../modes/frames/model";
import { surfaceContent } from "../modes/frames/layouts";
import type { Band, Card, Effect, LookId, Session, Surface } from "../store/session";

export type Mood = "slow" | "dance" | "depth";
export const MOODS: { id: Mood; label: string }[] = [{ id: "slow", label: "Slow" }, { id: "dance", label: "Dancefloor" }, { id: "depth", label: "3D" }];
export const LOOKS: { id: LookId; label: string; mood: Mood }[] = [
  { id: "names", label: "Names", mood: "slow" }, { id: "first", label: "First dance", mood: "slow" }, { id: "fairy", label: "Fairy lights", mood: "slow" }, { id: "night", label: "Starry night", mood: "slow" },
  { id: "silk", label: "Silk", mood: "slow" }, { id: "gold", label: "Liquid gold", mood: "slow" }, { id: "champagne", label: "Champagne", mood: "slow" }, { id: "finale", label: "Last song", mood: "slow" },
  { id: "party", label: "Party", mood: "dance" }, { id: "disco", label: "Disco", mood: "dance" }, { id: "rock", label: "Rock", mood: "dance" }, { id: "trad", label: "Trad", mood: "dance" },
  { id: "lasers", label: "Lasers", mood: "dance" }, { id: "eq", label: "Equaliser", mood: "dance" }, { id: "hearts", label: "Neon hearts", mood: "dance" }, { id: "flames", label: "Flames", mood: "dance" },
  { id: "tunnel", label: "Light tunnel", mood: "depth" }, { id: "cubes", label: "Cube wall", mood: "depth" }, { id: "bars", label: "Light bars", mood: "depth" }, { id: "retro", label: "The 80s", mood: "depth" },
];
/** Colours a look can be put in, and how fast it goes. Unset: the couple's colours once they're chosen, and normal speed. */
export type Tune = { pal?: string; pace?: number };
export const PALETTES: { id: string; label: string; c: [string, string] }[] = [
  { id: "gold", label: "Gold and wine", c: ["#ffb52e", "#a3154f"] }, { id: "blush", label: "Blush pink", c: ["#ff8fb0", "#c2418f"] }, { id: "sea", label: "Sea blue", c: ["#19c3ff", "#2743e6"] },
  { id: "emerald", label: "Emerald", c: ["#17c97a", "#0e6fae"] }, { id: "sunset", label: "Sunset", c: ["#ff7a1f", "#d81e6a"] }, { id: "violet", label: "Violet", c: ["#b04cff", "#3a3df0"] },
];
export const isLook = (v: unknown): v is LookId => LOOKS.some((l) => l.id === v);

const card = (id: string, words: string, design: Card["design"], p: Partial<Card> = {}): Card => ({ id, words, design, size: 1, where: "auto", high: "mid", move: "still", colour: "design", ...p });
export const CARDS: Card[] = [
  card("names", "{names}\n{date}", "gold"), card("dance", "First Dance", "signature"), card("cake", "Cut the cake!", "retro"),
  card("birthday", "Happy Birthday!", "party", { move: "beat" }), card("more", "ONE MORE TUNE!", "bulbs", { move: "beat" }), card("break", "Back in\n{countdown}", "neon"),
];
export const cardsOf = (b: Band | undefined): Card[] => b?.cards ?? CARDS;
export const newCard = (words = "Your words"): Card => card(Math.random().toString(36).slice(2, 9), words, "block");

/** One, two or three cloths side by side, ready to drag onto the real ones. */
export function backdrops(n: number): Surface[] {
  const gap = 0.025, w = (0.94 - gap * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => ({ ...makeSurface("rect", rect(0.03 + i * (w + gap), 0.05, w, 0.88), n > 1 ? `Backdrop ${i + 1}` : "Backdrop"), content: { kind: "effects" as const, effects: [lookFx("names")] } }));
}
/** A video or photo of their own, in place of a look. */
export type Clip = { id: string; each?: boolean; whole?: boolean };
const lookFx = (look: LookId | Clip, tune: Tune = {}): Effect => makeEffect("band", "#f5b04c", { blend: "normal", ...(typeof look === "string" ? { look, ...tune } : { mediaId: look.id, each: look.each || undefined, whole: look.whole || undefined }) }), wordsFx = (c: Card): Effect => makeEffect("words", "#ffffff", { card: c, blend: "normal" });
const fxOf = (s: Surface) => { const c = surfaceContent(s); return c.kind === "effects" ? c.effects ?? [] : []; };
export const isBandShape = (s: Surface) => !s.cells && fxOf(s).some((e) => e.id === "band" || e.id === "words");
/** A shape that has been added but shows nothing yet. */
const isEmpty = (s: Surface) => { const c = surfaceContent(s); return !s.cells && (c.kind === "media" ? !c.mediaId : c.kind === "effects" && !c.effects?.length); };
/** The shapes the band plays on: its own backdrops and any shape still empty, or every plain shape there is, or a new backdrop when there's nothing yet. */
export function stageFor(s: Session): { surfaces: Surface[]; on: Set<string>; made: boolean } {
  const all = s.frames.surfaces, mine = all.filter(isBandShape); if (mine.length) return { surfaces: all, on: new Set([...mine, ...all.filter(isEmpty)].map((x) => x.id)), made: false };
  const plain = all.filter((x) => !x.cells && !x.box); if (plain.length) return { surfaces: all, on: new Set(plain.map((x) => x.id)), made: false };
  const made = backdrops(1); return { surfaces: [...all, ...made], on: new Set(made.map((x) => x.id)), made: true };
}
const put = (s: Session, change: (fx: Effect[]) => Effect[]): Partial<Session> => {
  const { surfaces, on } = stageFor(s);
  return { mode: "frames", sensory: s.sensory?.on ? { ...s.sensory, on: false } : s.sensory, frames: { ...s.frames, blackout: false, surfaces: surfaces.map((x) => (on.has(x.id) ? { ...x, mediaId: undefined, content: { kind: "effects" as const, effects: change(fxOf(x)) } } : x)) } };
};
/** What's up now. */
export function upNow(s: Session): { look?: LookId; clip?: Clip; card?: Card; tune?: Tune } { const fx = s.frames.surfaces.filter(isBandShape).flatMap(fxOf), b = fx.find((e) => e.id === "band"); return { look: b?.mediaId ? undefined : b?.look, tune: b?.pal || b?.pace ? { pal: b.pal, pace: b.pace } : undefined, clip: b?.mediaId ? { id: b.mediaId, each: b.each, whole: b.whole } : undefined, card: fx.find((e) => e.id === "words")?.card }; }
/** A look, or a video of their own, on every backdrop. Words come down with it, except that Names brings up theirs. */
export function showLook(s: Session, look: LookId | Clip, words?: Card | null, tune?: Tune): Partial<Session> {
  const c = words !== undefined ? words : look === "names" ? cardsOf(s.band).find((x) => x.id === "names") ?? null : null;
  return put(s, () => [lookFx(look, tune), ...(c ? [wordsFx(c)] : [])]);
}
/** Other colours or speed for the look that's up. The words over it stay. */
export const tuneLook = (s: Session, p: Tune): Partial<Session> => { const up = upNow(s); return up.look ? showLook(s, up.look, up.card ?? null, { ...up.tune, ...p }) : {}; };
/** The picked shape, when it's one of someone's own and not a backdrop: their video goes on that alone. */
export const pickedShape = (s: Session): Surface | undefined => { const x = s.mode === "frames" ? s.frames.surfaces.find((q) => q.id === s.frames.sel) : undefined; return x && !isBandShape(x) ? x : undefined; };
export function clipOnShape(s: Session, x: Surface, c: Clip): Partial<Session> {
  const content = { kind: "media" as const, mediaId: c.id, fit: c.whole ? "fit" as const : "fill" as const }, cell = x.cells?.some((k) => k.id === s.frames.selCell) ? s.frames.selCell : undefined;
  const next = x.cells ? { ...x, cells: x.cells.map((k) => (!cell || k.id === cell ? { ...k, content: { ...content } } : k)) } : { ...x, mediaId: c.id, fit: content.fit, content };
  return { frames: { ...s.frames, blackout: false, surfaces: s.frames.surfaces.map((q) => (q.id === x.id ? next : q)) } };
}
/** A file that has just been saved, on the shape (or window) it was meant for. One that already had something keeps its Fit or Fill. */
export function attachTo(s: Session, id: string, shape: string, cell?: string): Partial<Session> | null {
  const x = s.frames.surfaces.find((q) => q.id === shape); if (!x) return null;
  const was = x.cells ? x.cells.find((k) => k.id === cell)?.content : surfaceContent(x);
  return clipOnShape({ ...s, frames: { ...s.frames, selCell: cell } }, x, { id, whole: was?.kind === "media" && !!was.mediaId && was.fit === "fit" });
}
/** Words over whatever look is up, or null to take them down. */
export const showCard = (s: Session, c: Card | null): Partial<Session> => put(s, (fx) => { const rest = fx.filter((e) => e.id !== "words"); return [...(rest.length ? rest : [lookFx("fairy")]), ...(c ? [wordsFx(c)] : [])]; });
/** Change a card, and the wall with it if that card is up. */
export function editCard(s: Session, c: Card): Partial<Session> {
  const list = cardsOf(s.band), cards = list.some((x) => x.id === c.id) ? list.map((x) => (x.id === c.id ? c : x)) : [...list, c];
  return { band: { ...s.band, cards }, ...(upNow(s).card?.id === c.id ? { frames: showCard(s, c).frames } : {}) };
}
/** Replace the band's backdrops with this many, keeping what they show. Shapes someone added themselves are never removed. */
export function setBackdrops(s: Session, n: number): Partial<Session> {
  const up = upNow(s), others = s.frames.surfaces.filter((x) => !(isBandShape(x) && /^Backdrop( \d)?$/.test(x.name))), next = { ...s, frames: { ...s.frames, surfaces: [...others, ...backdrops(n)] } };
  const now = up.clip ?? up.look, r = showLook(next, now ?? "names", now ? up.card ?? null : undefined, up.tune);
  return { ...r, frames: { ...r.frames!, sel: undefined, selCorner: undefined, selCell: undefined, selMask: undefined } };
}
/** The band goes off: fairy lights and a clock. Coming back brings up what was there before. */
export function startBreak(s: Session, mins: number, now = Date.now()): Partial<Session> {
  const up = upNow(s), clockCard = cardsOf(s.band).find((c) => c.words.includes("{countdown}")) ?? CARDS[5];
  return { ...showLook(s, "fairy", clockCard), band: { ...s.band, breakEnd: now + mins * 60000, before: s.band?.breakEnd ? s.band.before : { look: up.look ?? (up.clip ? undefined : "names"), clip: up.clip, card: up.card ?? null, tune: up.tune } } };
}
export function endBreak(s: Session): Partial<Session> { const b = s.band?.before; return { ...showLook(s, b?.clip ?? b?.look ?? "names", b ? b.card : undefined, b?.tune), band: { ...s.band, breakEnd: undefined, before: undefined } }; }
