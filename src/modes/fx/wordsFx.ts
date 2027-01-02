// Words made to be read across a dancefloor: eight finished designs, sized to fit, with the first line big and the rest under it.
import type { Card, Design, FontId } from "../../store/session";
import { fillWords } from "../../live/band";
import { canvasFont, fontOf, fontsLoaded } from "./fonts";
import { fitWords } from "./textFx";

type Ctx = CanvasRenderingContext2D; type Box = { x: number; y: number; w: number; h: number };
export const DESIGNS: { id: Design; label: string; font: FontId; under: FontId }[] = [
  { id: "gold", label: "Gold", font: "script", under: "classic" }, { id: "signature", label: "Signature", font: "script", under: "classic" },
  { id: "neon", label: "Neon", font: "hand", under: "hand" }, { id: "bulbs", label: "Light bulbs", font: "poster", under: "poster" },
  { id: "retro", label: "Retro", font: "elegant", under: "elegant" }, { id: "block", label: "Big block", font: "poster", under: "poster" },
  { id: "party", label: "Party", font: "poster", under: "hand" }, { id: "clean", label: "Clean", font: "poster", under: "classic" },
];
/** Too ornate to read small: the lines under them keep the design's own. */
const FANCY = new Set<FontId>(["script", "neon", "spooky", "gothic"]);
const ease = (v: number) => 1 - (1 - Math.min(1, Math.max(0, v))) ** 3, soft = (v: number) => { const c = Math.min(1, Math.max(0, v)); return c * c * (3 - 2 * c); };
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) || 0), css = (c: number[], a = 1) => `rgba(${c.map((v) => Math.round(Math.min(255, Math.max(0, v)))).join(",")},${a})`;
const toward = (h: string, to: number, k: number) => rgb(h).map((v) => v + (to - v) * k);
type Line = { s: string; font: FontId; size: number; y: number; w: number; big: boolean };
const cache = new Map<string, { lines: Line[]; w: number; h: number }>();
/** Lay the lines out as big as they'll go. */
export function layout(ctx: Ctx, text: string, d: Design, w: number, h: number, pick?: FontId): { lines: Line[]; w: number; h: number } {
  const key = [text, d, pick, Math.round(w), Math.round(h), fontsLoaded()].join("|"), had = cache.get(key); if (had) return had;
  const own = DESIGNS.find((x) => x.id === d)!, D = pick ? { font: pick, under: FANCY.has(pick) ? own.under : pick } : own, [first = "", ...more] = text.split("\n").map((x) => x.trim()).filter(Boolean);
  const wide = (font: FontId) => (s: string) => { ctx.font = canvasFont(font, 100); const m = ctx.measureText(s); return Math.max(m.width, (m.actualBoundingBoxLeft || 0) + (m.actualBoundingBoxRight || 0)) / 100; };
  const lh = (font: FontId) => 1.12 * fontOf(font).size, top = more.length ? 0.66 : 1, head = fitWords(first.split(/\s+/), wide(D.font), w, h * top, lh(D.font)), lines: Line[] = [];
  let y = 0; for (const s of head.lines) { lines.push({ s, font: D.font, size: head.size, y: y + (head.size * lh(D.font)) / 2, w: wide(D.font)(s) * head.size, big: true }); y += head.size * lh(D.font); }
  if (more.length) { // the lines under it share one size, never bigger than a bit over half
    const m = wide(D.under), size = Math.min(head.size * 0.55 * (fontOf(D.font).size / fontOf(D.under).size), (w * 0.94) / Math.max(...more.map(m), 1e-6), (h * 0.34) / (more.length * lh(D.under)));
    y += size * 0.15; for (const s of more) { lines.push({ s, font: D.under, size, y: y + (size * lh(D.under)) / 2, w: m(s) * size, big: false }); y += size * lh(D.under); }
  }
  lines.forEach((l) => { l.y -= y / 2; });
  const out = { lines, w: Math.max(...lines.map((l) => l.w), 1), h: y }; if (cache.size > 160) cache.clear(); cache.set(key, out); return out;
}

type Ink = { a: string; b: string; t: number; sec: number; beat: number };
/** Each draws one line, its middle at 0,0. */
const DRAW: Record<Design, (ctx: Ctx, l: Line, k: Ink) => void> = {
  gold: (ctx, l, { a, sec }) => {
    const z = l.size, c = rgb(a), g = ctx.createLinearGradient(0, -z * 0.55, 0, z * 0.5); g.addColorStop(0, css(toward(a, 255, 0.72))); g.addColorStop(0.42, css(c)); g.addColorStop(0.52, css(toward(a, 0, 0.3))); g.addColorStop(0.62, css(toward(a, 255, 0.45))); g.addColorStop(1, css(toward(a, 0, 0.22)));
    ctx.shadowColor = "rgba(20,8,0,.75)"; ctx.shadowBlur = z * 0.09; ctx.shadowOffsetY = z * 0.03; ctx.lineWidth = z * 0.03; ctx.strokeStyle = css(toward(a, 0, 0.72), 0.9); ctx.strokeText(l.s, 0, 0); ctx.shadowColor = "transparent"; ctx.fillStyle = g; ctx.fillText(l.s, 0, 0);
    const u = ((sec * 0.2) % 1) * 1.9 - 0.45, x = (u - 0.5) * l.w, s = ctx.createLinearGradient(x - z * 0.5, -z * 0.2, x + z * 0.5, z * 0.2); s.addColorStop(0, "rgba(255,255,255,0)"); s.addColorStop(0.5, "rgba(255,255,255,.95)"); s.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = s; ctx.fillText(l.s, 0, 0);
  },
  signature: (ctx, l, { a, sec }) => {
    const z = l.size, p = soft((sec - (l.big ? 0 : 1.4)) / 2.6), L = z * 5; ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = z * 0.08; ctx.strokeStyle = ctx.fillStyle = css(toward(a, 255, 0.82)); ctx.lineWidth = Math.max(1, z * 0.018);
    if (p < 1) { ctx.setLineDash([L * p, L]); ctx.strokeText(l.s, 0, 0); ctx.setLineDash([]); } ctx.globalAlpha *= soft((p - 0.55) / 0.45); ctx.fillText(l.s, 0, 0);
  },
  neon: (ctx, l, { a, b, sec, beat }) => {
    const z = l.size, c = l.big ? a : b, on = soft(sec / 1.1) * (0.9 + 0.1 * beat); ctx.lineCap = "round"; ctx.globalAlpha *= 0.25 + 0.75 * on;
    ctx.shadowColor = c; ctx.shadowBlur = z * 0.4; ctx.strokeStyle = css(rgb(c)); ctx.lineWidth = z * 0.085; ctx.strokeText(l.s, 0, 0); ctx.shadowBlur = z * 0.16; ctx.strokeText(l.s, 0, 0); ctx.shadowColor = "transparent"; ctx.fillStyle = css(toward(c, 255, 0.9)); ctx.strokeStyle = css(toward(c, 255, 0.9)); ctx.lineWidth = z * 0.012; ctx.strokeText(l.s, 0, 0); ctx.fillText(l.s, 0, 0);
  },
  bulbs: (ctx, l, { a, t }) => {
    const z = l.size, gap = z * 0.062; for (let i = 9; i > 0; i--) { ctx.strokeStyle = css(toward(a, 0, 0.72)); ctx.lineWidth = z * 0.15; ctx.strokeText(l.s, i * z * 0.005, i * z * 0.008); }
    ctx.lineWidth = z * 0.15; ctx.strokeStyle = css(toward(a, 0, 0.18)); ctx.strokeText(l.s, 0, 0); ctx.lineCap = "round"; // little bulbs run round the red edge, every other one lit
    for (const k of [0, 1]) { const lit = Math.floor(t) % 2 === k; ctx.setLineDash([0, gap * 2]); ctx.lineDashOffset = k * gap; ctx.lineWidth = z * 0.034; ctx.strokeStyle = lit ? "#fff3c4" : "#d98a3a"; ctx.shadowColor = "#ffc04d"; ctx.shadowBlur = lit ? z * 0.07 : 0; ctx.strokeText(l.s, 0, 0); }
    ctx.setLineDash([]); ctx.shadowColor = "#ffb84d"; ctx.shadowBlur = z * 0.05; ctx.fillStyle = "#fffaf0"; ctx.fillText(l.s, 0, 0);
  },
  retro: (ctx, l, { a, b }) => {
    const z = l.size, cols = [css(toward(a, 0, 0.55)), css(rgb(b)), css(rgb(a)), css(toward(b, 255, 0.45))]; ctx.lineJoin = "round"; cols.forEach((c, i) => { const k = cols.length - i; ctx.strokeStyle = c; ctx.lineWidth = z * 0.085 * k; ctx.strokeText(l.s, k * z * 0.012, k * z * 0.03); }); ctx.fillStyle = "#fff8ea"; ctx.fillText(l.s, 0, 0);
  },
  block: (ctx, l, { a, b }) => {
    const z = l.size; for (let i = 18; i > 0; i--) { ctx.fillStyle = css(toward(a, 0, 0.35 + 0.02 * i)); ctx.fillText(l.s, i * z * 0.0065, i * z * 0.0065); }
    const g = ctx.createLinearGradient(0, -z * 0.6, 0, z * 0.6); g.addColorStop(0, "#ffffff"); g.addColorStop(0.48, "#ffffff"); g.addColorStop(1, css(toward(b, 255, 0.25))); ctx.fillStyle = g; ctx.fillText(l.s, 0, 0); ctx.strokeStyle = css(toward(a, 0, 0.5)); ctx.lineWidth = z * 0.012; ctx.strokeText(l.s, 0, 0);
  },
  party: (ctx, l, { a, b, t, sec }) => {
    const z = l.size, all = Array.from(l.s), full = ctx.measureText(l.s).width, cols = [a, "#ffffff", b]; ctx.textAlign = "left"; let done = "";
    all.forEach((c, i) => { const x = -full / 2 + ctx.measureText(done).width, w = ctx.measureText(c).width, up = Math.abs(Math.sin(t * Math.PI * 0.5 + i * 0.5)) ** 0.8, pop = ease(sec * 2.2 - i * 0.09); done += c; if (c === " " || pop <= 0) return; ctx.save(); ctx.translate(x + w / 2, -up * z * 0.09); ctx.rotate(0.07 * Math.sin(t * Math.PI * 0.5 + i * 1.7)); ctx.scale(pop, pop); ctx.textAlign = "center"; ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(16,8,34,.92)"; ctx.lineWidth = z * 0.13; ctx.strokeText(c, 0, z * 0.02); ctx.fillStyle = cols[i % 3]; ctx.fillText(c, 0, 0); ctx.restore(); });
  },
  clean: (ctx, l) => { ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = l.size * 0.12; ctx.fillStyle = "#ffffff"; ctx.fillText(l.s, 0, 0); },
};

/** Words in a box. t: beats. sec: how long they've been up. beat: how hard the beat is landing, 0–1. */
export function paintWords(ctx: Ctx, b: Box, c: Card, t: number, sec: number, beat: number, c1: string, c2: string, back = true) {
  const text = fillWords(c.words).trim(); if (!text || !(b.w > 4) || !(b.h > 4)) return;
  const a = c.colour === "theirs" ? c1 : c.colour === "white" ? "#ffffff" : { gold: "#f0bd5a", signature: "#fff3da", neon: "#ff4fa0", bulbs: "#e23b3b", retro: "#f2792b", block: "#e0346f", party: "#ffd23f", clean: "#ffffff" }[c.design];
  const second = c.colour === "theirs" ? c2 : c.colour === "white" ? "#d8dce6" : { gold: "#f0bd5a", signature: "#fff3da", neon: "#4fd8ff", bulbs: "#ffd23f", retro: "#2f9c95", block: "#ffc23f", party: "#4fd8ff", clean: "#ffffff" }[c.design];
  const scroll = c.move === "scroll", flat = scroll ? text.replace(/\n+/g, "   ") : text, f = layout(ctx, flat, c.design, scroll ? 1e6 : b.w * 0.86, b.h * (scroll ? 0.4 : 0.72), c.font), ink = { a, b: second, t, sec, beat };
  const size = Math.min(1.6, Math.max(0.3, c.size)), hgt = f.h * size, room = Math.max(0, b.h * 0.92 - hgt) / 2, cy = b.y + b.h / 2 + (c.high === "top" ? -room : c.high === "low" ? room : -b.h * 0.03);
  ctx.save();
  if (back) { // dims the look behind the words: light colours on white cloth need something darker round them
    const rx = scroll ? b.w * 0.75 : Math.min(b.w * 0.75, f.w * size * 0.72 + hgt * 0.3), ry = hgt * 0.95, k = 0.62 * soft(sec / 0.8); ctx.save(); ctx.translate(b.x + b.w / 2, cy); ctx.scale(rx, ry); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(8,5,16,${k})`); g.addColorStop(0.55, `rgba(8,5,16,${k * 0.72})`); g.addColorStop(1, "rgba(8,5,16,0)"); ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  }
  const inn = ease(sec / 0.8), bump = c.move === "beat" ? 1 + 0.07 * beat : 1, x = scroll ? b.x + b.w / 2 + (b.w + f.w * size) * (0.5 - ((Math.max(0, sec) * b.w * 0.16) / (b.w + f.w * size)) % 1) : b.x + b.w / 2;
  ctx.translate(x, cy); ctx.scale(size * bump * (0.9 + 0.1 * inn), size * bump * (0.9 + 0.1 * inn)); ctx.globalAlpha *= Math.min(1, inn * 1.3); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  for (const l of f.lines) { ctx.save(); ctx.translate(0, l.y); ctx.font = canvasFont(l.font, l.size); DRAW[c.design](ctx, l, ink); ctx.restore(); }
  ctx.restore();
}
