// Words for the text effect: how they fit a shape, how they move, and how they're filled.
import type { Effect, TextMove, TextStyle } from "../../store/session";
import { fillWords } from "../../live/band";
import { canvasFont, fontOf, fontsLoaded } from "./fonts";

export const MOVES: { id: TextMove; label: string }[] = [
  { id: "scroll", label: "Scroll" }, { id: "still", label: "Still" }, { id: "pulse", label: "Pulse" }, { id: "bounce", label: "Bounce" },
  { id: "wave", label: "Wave" }, { id: "type", label: "Type out" }, { id: "words", label: "Word by word" }, { id: "fade", label: "Ghost fade" },
  { id: "zoom", label: "Zoom in" }, { id: "flicker", label: "Neon flicker" }, { id: "glitch", label: "Glitch" },
];
export const STYLES: { id: TextStyle; label: string }[] = [{ id: "glow", label: "Glow" }, { id: "plain", label: "Plain" }, { id: "outline", label: "Outline" }, { id: "rainbow", label: "Rainbow" }];

const frac = (v: number) => v - Math.floor(v);
const rnd = (n: number) => frac(Math.sin(n * 127.1) * 43758.5453);
const ease = (v: number) => 1 - (1 - Math.min(1, Math.max(0, v))) ** 3;

/** Break words into lines so they come out as big as possible in a w × h box. `width` measures a line at size 1. */
export function fitWords(words: string[], width: (s: string) => number, w: number, h: number, lineH: number): { lines: string[]; size: number } {
  let best = { lines: [words.join(" ")], size: 0 };
  const seen = new Set<string>();
  for (let n = 1; n <= Math.min(words.length, 8); n++) {
    // the narrowest wrap that still takes n lines
    let lo = 0, hi = width(words.join(" ")), lines = [words.join(" ")];
    for (let k = 0; k < 14; k++) {
      const mid = (lo + hi) / 2, out: string[] = [];
      for (const x of words) { const j = out.length ? `${out.at(-1)} ${x}` : x; if (out.length && width(j) <= mid) out[out.length - 1] = j; else out.push(x); }
      if (out.length <= n) { hi = mid; lines = out; } else lo = mid;
    }
    const key = lines.join("\n");
    if (seen.has(key)) continue;
    seen.add(key);
    const size = Math.min(w / Math.max(...lines.map(width), 1e-6), h / (lines.length * lineH));
    if (size > best.size) best = { lines, size };
  }
  return best;
}

const cache = new Map<string, { lines: string[]; size: number }>();
function fit(ctx: CanvasRenderingContext2D, e: Effect, words: string[], w: number, h: number) {
  const key = [words.join(" "), e.font, Math.round(w), Math.round(h), fontsLoaded()].join("|");
  let f = cache.get(key);
  if (!f) {
    ctx.font = canvasFont(e.font, 100);
    // swashes can stick out past the letters' own width
    const width = (s: string) => { const m = ctx.measureText(s); return Math.max(m.width, m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / 100; };
    f = fitWords(words, width, w * 0.88, h * 0.84, 1.15 * fontOf(e.font).size);
    if (cache.size > 200) cache.clear();
    cache.set(key, f);
  }
  return f;
}

/** How many letters Type out shows, and whether its cursor is lit. Each letter takes a quarter beat, then it waits 4 beats. */
export function typed(t: number, n: number): { shown: number; cursor: boolean } {
  const len = n / 4 + 4, at = ((t % len) + len) % len;
  return { shown: Math.min(n, Math.floor(at * 4) + 1), cursor: at * 4 < n || frac(at) < 0.5 };
}

type Box = { x: number; y: number; w: number; h: number };
export function paintText(ctx: CanvasRenderingContext2D, b: Box, e: Effect, t: number) {
  const text = fillWords(e.text ?? "").trim(), move = e.move ?? "scroll", style = e.style ?? "glow", scale = e.textSize ?? 1, base = ctx.globalAlpha;
  if (!text) return;
  ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.lineJoin = "round";
  const put = (s: string, x: number, y: number, size: number, hue: number, colour = e.color) => {
    ctx.fillStyle = ctx.strokeStyle = style === "rainbow" && colour === e.color ? `hsl(${(((hue * 300 + t * 60) % 360) + 360) % 360} 95% 60%)` : colour;
    if (style === "glow" || style === "rainbow") { ctx.shadowColor = ctx.fillStyle as string; ctx.shadowBlur = size * 0.3; }
    if (style === "outline") { ctx.lineWidth = Math.max(1.5, size * 0.035); ctx.strokeText(s, x, y); } else ctx.fillText(s, x, y);
  };
  /** Letter by letter when each needs its own place or colour; otherwise whole, which keeps joined-up fonts joined. */
  const line = (s: string, x: number, y: number, size: number, each?: (i: number) => number, from = 0, total = s.length) => {
    if (!each && style !== "rainbow") return put(s, x, y, size, 0);
    const ch = Array.from(s); let done = "";
    ch.forEach((c, i) => { put(c, x + ctx.measureText(done).width, y + (each?.(from + i) ?? 0), size, (from + i) / Math.max(1, total)); done += c; });
  };

  if (move === "scroll") {
    const size = Math.max(14, Math.min(b.h * 0.34, b.w * 0.16)) * scale;
    ctx.font = canvasFont(e.font, size);
    const tw = ctx.measureText(text).width;
    return line(text, b.x + b.w - ((t * 0.25) % 1) * (b.w + tw), b.y + b.h / 2, size);
  }

  const all = text.split(/\s+/), words = move === "words" ? [all[((Math.floor(t) % all.length) + all.length) % all.length]] : all;
  const f = fit(ctx, e, words, b.w, b.h), px = f.size * scale;
  const lh = px * 1.15 * fontOf(e.font).size, total = f.lines.join("").length;
  let k = 1, dy = 0, alpha = 1, left = Infinity, cursor = false;
  const u = frac(t), long = frac(t / 8) * 8; // one beat, and a slow 8-beat round
  if (move === "pulse") k = 0.86 + 0.14 * Math.exp(-4 * u);
  else if (move === "bounce") { k = 0.84; dy = (0.5 - Math.abs(Math.sin(u * Math.PI))) * px * 0.3; }
  else if (move === "wave") k = 0.84;
  else if (move === "words") k = 0.8 + 0.2 * ease(u * 4);
  else if (move === "fade") { alpha = 0.5 - 0.5 * Math.cos((long / 8) * 2 * Math.PI); dy = (0.5 - long / 8) * px * 0.25; k = 0.92; }
  else if (move === "zoom") { k = 0.15 + 0.85 * ease(long / 2); alpha = Math.min(1, long, (8 - long) / 1.5); }
  else if (move === "flicker") alpha = rnd(Math.floor(t * 5)) < 0.14 ? 0.35 : 1;
  else if (move === "type") ({ shown: left, cursor } = typed(t, total));
  ctx.font = canvasFont(e.font, px);
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2 + dy); ctx.scale(k, k);
  ctx.globalAlpha = base * alpha;
  let from = 0;
  f.lines.forEach((full, i) => {
    const s = Array.from(full).slice(0, Math.max(0, left)).join(""), y = (i - (f.lines.length - 1) / 2) * lh, x = -ctx.measureText(full).width / 2;
    if (move === "glitch") {
      const n = Math.floor(t * 6), hit = rnd(n * 3 + i) < 0.45, j = hit ? (rnd(n + i * 7) - 0.5) * px * 0.3 : 0;
      ctx.globalAlpha = base * 0.7;
      put(s, x + px * 0.035 + j, y, px, 0, "#ff2bd6"); put(s, x - px * 0.035 - j, y, px, 0, "#00e5ff");
      ctx.globalAlpha = base;
      line(s, x + j * 0.3, y, px, undefined, from, total);
    } else line(s, x, y, px, move === "wave" ? (n) => Math.sin(t * Math.PI + n * 0.6) * px * 0.14 : undefined, from, total);
    if (cursor && left > 0 && left <= full.length + 0.5 || (cursor && i === f.lines.length - 1 && left >= full.length && left !== Infinity)) ctx.fillRect(x + ctx.measureText(s).width + px * 0.06, y - px * 0.38, Math.max(2, px * 0.05), px * 0.76);
    left -= full.length; from += full.length;
  });
}
