// The looks for a wedding band. Each is one picture painted once a frame, and every backdrop shows its own part of it, so it runs
// across the gaps. Made for white cloth under stage light: full, strong colour and big shapes, hardly any black or fine detail.
import { band, beatHits, C1, C2, danceTime, groupPlace, liveHits, mediaInUse, steady } from "../../live/band";
import type { Card, Effect, LookId } from "../../store/session";
import { micBands, micOn } from "./audio";
import { mediaEl } from "./paint";
import { PALETTES } from "../../live/night";
import { rgbOf, shade, type LookShader } from "./shaderFx";
import { paintWords } from "./wordsFx";

type Ctx = CanvasRenderingContext2D; type Box = { x: number; y: number; w: number; h: number };
const TAU = Math.PI * 2, rnd = (n: number) => { const s = Math.sin(n * 12.9898 + 2.7) * 43758.5453; return s - Math.floor(s); }, ease = (v: number) => { const c = Math.min(1, Math.max(0, v)); return c * c * (3 - 2 * c); };
/** On each beat this jumps up and falls away. From the mic's kicks when it's listening, otherwise from the tempo. */
export const beatNow = (t: number) => Math.min(1, steady(liveHits(micOn()) ?? beatHits(t)).reduce((m, h) => Math.max(m, h.v * Math.min(1, h.age * 12) * Math.exp(-h.age * 2.6)), 0));
/** Which shader, whether it runs on beats or seconds, and its colours until the couple's are chosen. */
const RECIPE: Record<LookId, { id: LookShader; beat: boolean; a: string; b: string; /** These keep their own colours. */ own?: boolean }> = {
  names: { id: "lk_bokeh", beat: false, a: "#d9587f", b: "#b0418f" }, first: { id: "lk_bokeh", beat: false, a: "#f0872f", b: "#b8327a" }, fairy: { id: "lk_fairy", beat: false, a: "#c9566e", b: "#7b3f9e" }, party: { id: "lk_party", beat: true, a: "#ff1f7d", b: "#2458ff" },
  disco: { id: "lk_disco", beat: true, a: "#ff8a1a", b: "#d3206c" }, rock: { id: "lk_lamps", beat: true, a: "#ff5a1f", b: "#ffb02e", own: true }, trad: { id: "lk_trad", beat: false, a: "#1f9e5a", b: "#f2a93b", own: true }, finale: { id: "lk_finale", beat: false, a: "#ffae2b", b: "#5b2be0" },
  silk: { id: "lk_silk", beat: false, a: "#f0718f", b: "#8a2f8f" }, gold: { id: "lk_gold", beat: false, a: "#c9781f", b: "#f5c766" }, night: { id: "lk_night", beat: false, a: "#ff7ea0", b: "#2f4fd8" }, champagne: { id: "lk_champ", beat: false, a: "#e59a2c", b: "#f4c877" },
  lasers: { id: "lk_laser", beat: true, a: "#19e36b", b: "#2a6bff" }, eq: { id: "lk_eq", beat: true, a: "#ff2a8a", b: "#3a3dff" }, hearts: { id: "lk_hearts", beat: true, a: "#ff2f6d", b: "#8a2be0" }, flames: { id: "lk_flames", beat: true, a: "#ff4a0a", b: "#ffb020" },
  tunnel: { id: "lk_tunnel", beat: true, a: "#ff2d8f", b: "#2f6bff" }, cubes: { id: "lk_cubes", beat: true, a: "#ff7a1f", b: "#7a22d8" }, bars: { id: "lk_bars", beat: true, a: "#ffb347", b: "#ff3d7f" }, retro: { id: "lk_retro", beat: true, a: "#ff2e93", b: "#4a1fd6" },
};

/** Looks that move with the song. The rest take their time. */
export const dances = (l: LookId) => RECIPE[l].beat;
/** The two colours a look is painted in. */
export function coloursOf(l: LookId, pal?: string): [string, string] { const r = RECIPE[l], b = band(), p = PALETTES.find((x) => x.id === pal); return p ? p.c : pal === "theirs" ? [b.c1 ?? C1, b.c2 ?? C2] : pal === "own" || r.own ? [r.a, r.b] : [b.c1 || r.a, b.c2 || r.b]; }

// flowers, each drawn once and then stamped
const stamps = new Map<string, HTMLCanvasElement | null>();
function stamp(key: string, size: number, draw: (g: Ctx) => void) { if (!stamps.has(key)) { if (stamps.size > 40) stamps.clear(); const c = document.createElement("canvas"); c.width = c.height = size; const g = c.getContext("2d"); if (g) { g.translate(size / 2, size / 2); draw(g); } stamps.set(key, g ? c : null); } return stamps.get(key) ?? null; }
const mixTo = (h: string, to: number[], k: number, a = 1) => { const c = rgbOf(h); return `rgba(${c.map((v, i) => Math.round(255 * (v + (to[i] - v) * k))).join(",")},${a})`; };
const rose = (colour: string, n: number) => stamp(`rose${colour}${n}`, 220, (g) => {
  for (let ring = 5; ring >= 0; ring--) { const r = 16 + ring * 15, count = 4 + ring, turn = n + ring * 0.7; for (let i = 0; i < count; i++) { const a = turn + (i / count) * TAU, x = Math.cos(a) * r * 0.52, y = Math.sin(a) * r * 0.52, q = g.createRadialGradient(x - Math.cos(a) * r * 0.5, y - Math.sin(a) * r * 0.5, 0, x, y, r * 0.86); q.addColorStop(0, mixTo(colour, [0.25, 0, 0.08], 0.5)); q.addColorStop(0.6, mixTo(colour, [1, 1, 1], 0.05 + 0.03 * ring)); q.addColorStop(1, mixTo(colour, [1, 1, 1], 0.28 + 0.05 * ring)); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, r * 0.62, r * 0.52, a + Math.PI / 2, 0, TAU); g.fill(); } }
});
const leaves = (n: number) => stamp(`leaf${n}`, 300, (g) => { const col = ["#7fa88c", "#5c8f72", "#93b59a"][n % 3]; g.strokeStyle = "#48715a"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 130); g.quadraticCurveTo(20 * (n % 2 ? 1 : -1), 0, 0, -130); g.stroke(); for (let i = 0; i < 9; i++) { const y = 110 - i * 27, x = 10 * (n % 2 ? 1 : -1) * (1 - ((y / 130) ** 2)); for (const s of [-1, 1]) { const l = 44 - i * 2.6; g.save(); g.translate(x, y); g.rotate(s * (1 - i * 0.05)); const q = g.createLinearGradient(0, 0, 0, -l); q.addColorStop(0, "#456e58"); q.addColorStop(1, col); g.fillStyle = q; g.beginPath(); g.ellipse(0, -l / 2, l * 0.3, l / 2, 0, 0, TAU); g.fill(); g.restore(); } } });
function florals(ctx: Ctx, W: number, H: number, c1: string, c2: string, t: number, sec: number) {
  const u = H, put = (pic: HTMLCanvasElement | null, x: number, y: number, s: number, a: number, k: number) => { if (!pic || k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k); ctx.drawImage(pic, -s / 2, -s / 2, s, s); ctx.restore(); };
  const cols = [c1, c2, "#ffe3d3"]; let n = 0; // along the top, thick in the corners and thin in the middle, clear of the drums
  const along = Math.round(8 + (W / H) * 9), spot = (i: number) => { const v = (i + 0.5) / along, edge = Math.abs(v * 2 - 1), d = (0.02 + 0.3 * edge ** 3.2) * H; return { x: v * W, d, edge }; };
  for (let i = 0; i < along; i++) { const { x, d, edge } = spot(i); for (let j = 0; j < 2 + Math.round(edge * 2); j++) { n++; put(leaves(n), x + (rnd(n) - 0.5) * 0.14 * u, d * rnd(n + 30) + 0.02 * u, u * (0.2 + 0.14 * rnd(n + 9)), Math.PI * (0.75 + 0.5 * rnd(n + 4)) + 0.05 * Math.sin(t * 0.7 + n), ease(sec * 1.1 - 0.5 * edge - 0.3 * rnd(n))); } }
  for (let i = 0; i < along; i++) { const { x, d, edge } = spot(i); for (let j = 0; j < 1 + Math.round(edge ** 2 * 3); j++) { n++; put(rose(cols[n % 3], n % 4), x + (rnd(n) - 0.5) * 0.12 * u, d * (0.1 + 0.9 * rnd(n + 30)) + 0.015 * u, u * (0.09 + 0.1 * rnd(n + 9) * (0.5 + edge)), n + 0.05 * Math.sin(t * 0.6 + n), ease(sec * 1.1 - 0.9 - 0.5 * (1 - edge) - 0.6 * rnd(n + 2))); } }
  for (let i = 0; i < 26; i++) { const sp = 0.035 + 0.03 * rnd(i), y = ((rnd(i + 8) + t * sp) % 1.15) * H - 0.07 * H, x = (rnd(i + 3) + 0.03 * Math.sin(t * 0.5 + i)) * W, s = u * (0.014 + 0.012 * rnd(i + 5)); ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.5 + i); ctx.scale(1, 0.45 + 0.5 * Math.abs(Math.sin(t * 0.8 + i))); ctx.globalAlpha = 0.9 * ease(sec); ctx.fillStyle = mixTo(cols[i % 3], [1, 1, 1], 0.35); ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.7, 0, 0, TAU); ctx.fill(); ctx.restore(); }
}

/** The eight bands for the equaliser, bass first: the room's own sound when the mic is on, otherwise a made-up drum kit that keeps the tempo. */
const bars = new Float32Array(8);
export function soundBars(t: number, now: number, heard: number[] = micBands(8)): number[] {
  const f = (d: number) => { const u = (((t / d) % 1) + 1) % 1; return Math.exp(-u * 3.2); }, back = Math.exp(-((((t + 1) / 2) % 1) * 2) * 2.4), fall = Math.min(0.2, Math.max(0, (now - barsAt) / 1000)) * 0.75; barsAt = now;
  for (let i = 0; i < 8; i++) { const v = i / 7, made = 0.2 + 0.68 * f(1) * (1 - v) ** 1.5 + 0.5 * back * Math.exp(-((v - 0.5) ** 2) * 14) + 0.34 * v * (0.6 + 0.4 * f(1)) + 0.16 * Math.sin(t * 0.79 + i * 1.4) ** 2, go = Math.min(1, heard.length ? heard[i] * 1.15 : made); bars[i] = Math.max(go, bars[i] - fall); } // up at once, down slowly: a fast flicker right across the cloth isn't safe for everyone
  return [...bars];
}
let barsAt = 0;

const pics = new Map<string, { c: HTMLCanvasElement; at: number }>();
/** The whole look, painted at most once a frame however many backdrops there are. */
function lookPicture(key: string, { look, pal, pace = 1 }: Show, aspect: number, t: number, sec: number, now: number): HTMLCanvasElement | null {
  let p = pics.get(key); if (!p) { if (pics.size > 3) pics.clear(); p = { c: document.createElement("canvas"), at: -1 }; pics.set(key, p); }
  const as = Math.min(6, Math.max(0.3, aspect)), W = Math.round(as > 1 ? Math.min(1280, 640 * as) : 640 * as), H = Math.round(W / as);
  if (p.at === now && p.c.width === W) return p.c; if (p.c.width !== W || p.c.height !== H) { p.c.width = W; p.c.height = H; } p.at = now;
  const g = p.c.getContext("2d"); if (!g) return null; const r = RECIPE[look], [c1, c2] = coloursOf(look, pal), s = now / 1000;
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
  if (!shade(g, r.id, { x: 0, y: 0, w: W, h: H }, c1, (r.beat ? t : s % 3600) * pace, beatNow(t), look === "eq" ? { hands: soundBars(t, now).map((x) => ({ x, y: 0, s: 0 })), w: 0, h: 0, hum: 0, breath: null } : null, c2)) { const q = g.createLinearGradient(0, 0, W, H); q.addColorStop(0, c1); q.addColorStop(1, c2); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  if (look === "names") florals(g, W, H, c1, c2, s % 3600, sec);
  return p.c;
}

// the band's own videos: each starts from the top when it's brought up, and rests when nothing shows it, as a phone can only play a few
const clips = new Map<string, number>();
let swept = 0, tiny: HTMLCanvasElement | null = null;
function rest(now: number) { if (now - swept < 500) return; swept = now; for (const [id, at] of clips) if (now - at > 1500 && !mediaInUse(id)) { const el = mediaEl(id); if (el instanceof HTMLVideoElement) { el.dataset.held = "1"; el.pause(); } clips.delete(id); } }
/** One video or photo in a box. Showing all of it puts a soft, blown-up copy behind, so there's no bare cloth at the sides. */
export function paintClip(ctx: Ctx, b: Box, id: string, whole: boolean, now = performance.now()) {
  const el = mediaEl(id), fresh = !clips.has(id); if (!el) return;
  if (el instanceof HTMLVideoElement && (fresh || el.dataset.held)) { delete el.dataset.held; if (fresh && el.readyState > 0) el.currentTime = 0; Promise.resolve(el.play()).catch(() => {}); } clips.set(id, now);
  const iw = "videoWidth" in el ? el.videoWidth : "naturalWidth" in el ? el.naturalWidth : el.width, ih = "videoHeight" in el ? el.videoHeight : "naturalHeight" in el ? el.naturalHeight : el.height; if (!iw || !ih) return;
  const fill = Math.max(b.w / iw, b.h / ih), fit = Math.min(b.w / iw, b.h / ih), put = (pic: CanvasImageSource, k: number) => ctx.drawImage(pic, b.x + (b.w - iw * k) / 2, b.y + (b.h - ih * k) / 2, iw * k, ih * k);
  ctx.save(); ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.clip(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  if (whole && fill > fit * 1.03) { tiny ??= document.createElement("canvas"); tiny.width = 20; tiny.height = Math.max(2, Math.round((20 * ih) / iw)); const g = tiny.getContext("2d"); if (g) { g.imageSmoothingQuality = "high"; g.drawImage(el, 0, 0, tiny.width, tiny.height); put(tiny, fill * 1.1); ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(b.x, b.y, b.w, b.h); } put(el, fit); } else put(el, whole ? fit : fill);
  ctx.restore();
}

type Show = { look: LookId; pal?: string; pace?: number; clip?: string; each?: boolean; whole?: boolean };
const keyOf = (s: Show) => s.clip ?? [s.look, s.pal, s.pace].join("|");
type Seen = { look?: Show; card?: string; at: number; cardAt: number; was?: Show };
const seen = new Map<string, Seen>();
const SWAP = 900;
const memory = (id: string, now: number) => { let m = seen.get(id); if (!m) { if (seen.size > 40) seen.clear(); m = { at: now, cardAt: now }; seen.set(id, m); } return m; };
/** This backdrop's part of the look. A new look melts in over the old one. */
export function paintLook(ctx: Ctx, b: Box, id: string, e: Pick<Effect, "look" | "mediaId" | "each" | "whole" | "pal" | "pace">, beats: number, now = performance.now()) {
  const t = danceTime(beats);
  const m = memory(id, now); const show: Show = { look: e.look ?? "party", pal: e.pal, pace: e.pace, clip: e.mediaId, each: e.each, whole: e.whole }; if (!m.look || keyOf(m.look) !== keyOf(show)) { m.was = m.look; m.at = now; } m.look = show; rest(now);
  const g = groupPlace(id, b), part = (l: Show, a: number) => { const was = ctx.globalAlpha; ctx.globalAlpha = was * a; if (l.clip) paintClip(ctx, l.each ? b : g, l.clip, !!l.whole, now); else { const pic = lookPicture(keyOf(l), l, g.w / g.h, t, (now - m.at) / 1000 + (l === m.was ? 60 : 0), now); if (pic) ctx.drawImage(pic, g.x, g.y, g.w, g.h); } ctx.globalAlpha = was; };
  const k = ease((now - m.at) / SWAP); if (k < 1 && m.was) part(m.was, 1); part(show, m.was ? k : 1);
}
/** The words: across everything, on the middle backdrop, or on each. */
export function paintCard(ctx: Ctx, b: Box, id: string, c: Card, beats: number, now = performance.now()) {
  const t = danceTime(beats);
  const m = memory(id, now); if (m.card !== c.id) { m.card = c.id; m.cardAt = now; }
  const g = groupPlace(id, b), where = c.where === "auto" ? (g.of > 2 ? "middle" : g.of === 2 ? "each" : "all") : c.where; if (where === "middle" && !g.middle) return;
  paintWords(ctx, where === "all" ? g : b, c, t, (now - m.cardAt) / 1000, beatNow(t), band().c1 ?? C1, band().c2 ?? C2);
}
export const cardDown = (id: string) => { const m = seen.get(id); if (m) m.card = undefined; };
