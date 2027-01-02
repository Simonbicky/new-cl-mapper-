// What makes the show a wedding band's: the couple's names, where the drummer sits, how lively things are, and the break.
// The effects are painted outside React, so the show being drawn is kept here for them to read.
import type { Band, Effect, Surface } from "../store/session";
import { listen } from "./bus";
import { calmFilter, comfort, isSlow, paceRate, sensoryOn, slowTime } from "./sensory";
import type { Sensory } from "../store/session";

export const C1 = "#f5b04c", C2 = "#ff9fb8";

let cur: Band = {}, biggest: string | undefined, order = new Map<string, number>();
const area = (s: Surface) => { const [a, b, c, d] = s.corners; return Math.abs((a.x * b.y - b.x * a.y) + (b.x * c.y - c.x * b.y) + (c.x * d.y - d.x * c.y) + (d.x * a.y - a.x * d.y)) / 2; };
/** The largest shape: on a gig that's the backdrop. */
export const backdropOf = (list: Surface[]): Surface | undefined => list.reduce<Surface | undefined>((m, s) => (!m || area(s) > area(m) ? s : m), undefined);
type Place = { x: number; y: number; w: number; h: number; of: number; middle: boolean; sw: number; sh: number };
let group = new Map<string, Place>();
/** Where the whole picture lies, seen from one backdrop's box: every backdrop shows its own part of it. */
export function groupPlace(id: string, b: { x: number; y: number; w: number; h: number }) { const p = group.get(id); if (!p) return { ...b, of: 1, middle: true }; const kx = b.w / p.sw, ky = b.h / p.sh; return { x: b.x - p.x * kx, y: b.y - p.y * ky, w: p.w * kx, h: p.h * ky, of: p.of, middle: p.middle }; }
function line(surfaces: Surface[], aspect: number) {
  const list = surfaces.filter((s) => !s.cells && s.content?.kind === "effects" && s.content.effects?.some((e) => e.id === "band" || e.id === "words")).map((s) => { const xs = s.corners.map((c) => c.x * aspect), ys = s.corners.map((c) => c.y), x = Math.min(...xs), y = Math.min(...ys); return { id: s.id, x, y, w: Math.max(0.01, Math.max(...xs) - x), h: Math.max(0.01, Math.max(...ys) - y) }; });
  const x0 = Math.min(...list.map((p) => p.x)), y0 = Math.min(...list.map((p) => p.y)), W = Math.max(...list.map((p) => p.x + p.w)) - x0, H = Math.max(...list.map((p) => p.y + p.h)) - y0;
  const mid = [...list].sort((a, b) => a.x + a.w / 2 - b.x - b.w / 2)[Math.floor((list.length - 1) / 2)]?.id;
  group = new Map(list.map((p) => [p.id, { x: p.x - x0, y: p.y - y0, w: W, h: H, of: list.length, middle: p.id === mid, sw: p.w, sh: p.h }]));
}
let tempo = 120;
/** The show's tempo, for anything painted outside React. */
export const tempoNow = () => tempo;
let fast = false, used = new Set<string>();
/** Is this video or photo on any shape just now? */
export const mediaInUse = (id: string) => used.has(id);
/** Looks that hit on the beat go at half time in fast songs, so nothing ever flashes more than about twice a second. */
export const danceTime = (t: number) => (fast ? t / 2 : t);
/** Kicks close together count as one. */
export function steady<T extends { age: number }>(hits: T[], gap = 0.84): T[] { const out: T[] = []; for (const h of [...hits].sort((a, b) => b.age - a.age)) if (!out.length || out.at(-1)!.age - h.age >= gap) out.push(h); return out; }
export function setBand(b: Band | undefined, surfaces: Surface[], aspect = 16 / 9, bpm = 120) { cur = b ?? {}; tempo = bpm; fast = bpm > 130; used = new Set(surfaces.flatMap((s) => [s.content, ...(s.cells?.map((c) => c.content) ?? [])]).flatMap((c) => [c?.mediaId, ...(c?.effects?.map((e) => e.mediaId) ?? [])]).filter((x): x is string => !!x).concat(surfaces.flatMap((s) => s.mediaId ?? []))); biggest = backdropOf(surfaces)?.id; line(surfaces, aspect); order = new Map(surfaces.map((s, i) => [s.id, i])); }
/** A shape's place in the list, so Chase runs from one shape to the next. */
export const orderOf = (id: string) => order.get(id) ?? 0;
export const band = () => cur;
export const isBackdrop = (id: string) => id === biggest;

// words
export const names = (b: Band) => [b.a, b.b].map((x) => x?.trim()).filter(Boolean).join(" & ") || "Your names";
const two = (n: number) => String(n).padStart(2, "0");
/** Minutes and seconds left, or null with no break on. A break left running is forgotten after ten minutes. */
export function breakLeft(b: Band, now = Date.now()): number | null {
  if (!b.breakEnd || now > b.breakEnd + 600000) return null;
  return Math.max(0, Math.ceil((b.breakEnd - now) / 1000));
}
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${two(sec % 60)}`;
/** Swap {names}, {date} and {countdown} for this wedding's. */
export const fillWords = (text: string, b = cur, now = Date.now()) => (!text.includes("{") ? text
  : text.replace(/\{names\}/gi, names(b)).replace(/\{date\}/gi, b.date?.trim() ?? "").replace(/\{countdown\}/gi, clock(breakLeft(b, now) ?? 0)));

/** Goes with the picture's own brightness, as a CSS filter. */
export function lookFilter(s: Pick<Surface, "brightness" | "contrast" | "saturation" | "hue">, calm?: Sensory): string | undefined {
  const n = (v: number) => +v.toFixed(3), { contrast = 1, saturation = 1, hue = 0 } = s;
  const own = [contrast !== 1 && `contrast(${n(contrast)})`, saturation !== 1 && `saturate(${n(saturation)})`, hue % 360 !== 0 && `hue-rotate(${n(hue)}deg)`].filter(Boolean).join(" ");
  const light = calm?.on ? calmFilter(s.brightness, calm) : s.brightness !== 1 ? `brightness(${n(s.brightness)})` : "";
  return [light, own].filter(Boolean).join(" ") || undefined;
}
/** Effects that land on the beat keep to it, however lively things are. */
const ON_BEAT = new Set<Effect["id"]>(["pulse", "strobe", "chase", "checker", "ripple", "hearts", "burst", "text"]);
let flowBeat: number | null = null, extra = 0;
/** Time for everything else. In a sensory space it runs slower, and is added up as it goes, so moving the slider never makes a picture jump. */
export function timeFor(id: Effect["id"], beat: number): number {
  if (isSlow(id)) return slowTime(id);
  if (ON_BEAT.has(id)) return beat;
  if (sensoryOn() && flowBeat !== null && beat !== flowBeat) { const d = beat - flowBeat; if (d > 0 && d < 8) extra += d * ((paceRate(comfort().pace) * 0.6) - 1); }
  flowBeat = beat;
  return beat + extra;
}
/** The couple's two colours in turn, when asked for. Words keep their own colour, so they stay readable. */
export const dress = (e: Effect, i: number, b = cur): Effect => (b.tint && e.id !== "text" && e.id !== "media" ? { ...e, color: i % 2 ? b.c2 ?? C2 : b.c1 ?? C1 } : e);

// kicks, heard by the mic or sent by MIDI
let hits: { at: number; v: number }[] = [], heardAt = -Infinity;
export function addHit(v = 1, now = performance.now()) { hits = [...hits.filter((h) => now - h.at < 2500), { at: now, v }]; heardAt = now; }
/** Each kick still on screen: its age in beats at 120, how hard it was, and a number that stays with it. null: nothing to hear, so go by the tempo. */
export function liveHits(listening: boolean, now = performance.now()): { age: number; v: number; seed: number }[] | null {
  if (!listening && now - heardAt > 20000) return null;
  return hits.filter((h) => now - h.at < 2500).map((h) => ({ age: (now - h.at) / 500, v: h.v, seed: Math.round(h.at) % 9973 }));
}
/** From the tempo instead: one on every beat. */
export const beatHits = (t: number) => { const n = Math.floor(t), f = t - n; return [0, 1, 2].map((k) => ({ age: f + k, v: 1, seed: (((n - k) % 9973) + 9973) % 9973 })); };
if (typeof window !== "undefined") listen((m) => { if (m.type === "hit") addHit(m.v); });

/** Finds kick drum hits in the loudness of the low end: a sudden jump well above how loud it has been. */
export function kickFinder() {
  let avg = 0, was = 0, last = -Infinity;
  return (v: number, t: number, sense = 0.5): number => {
    const floor = 0.03 - sense * 0.026, over = 2.05 - sense * 1.2;
    const hit = v > floor && v > avg * over && v > was && t - last > 170;
    const k = hit ? Math.min(1, 0.65 + 0.35 * Math.min(1, v / Math.max(0.0001, avg * over * 2))) : 0;
    avg += (v - avg) * (v > avg ? 0.06 : 0.1); was = v;
    if (hit) last = t;
    return k;
  };
}
