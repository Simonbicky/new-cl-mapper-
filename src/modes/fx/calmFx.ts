// Touch light: soft light that blooms wherever someone touches and fades away slowly. Nothing else on the wall moves by itself.
import { TOUCH_MS, touchesNow } from "../../live/sensory";
import { breathNow, handsNow, humNow, stepPlay } from "../../live/play";
import type { Pt } from "../../store/session";
import { rgbOf, partner, type Playing } from "./shaderFx";

/** Turns a place on the whole picture into a place in the box being painted (pixels). */
let place: ((p: Pt) => Pt | null) | null = null;
export const setTouchPlace = (f: typeof place) => { place = f; };
/** What the person is doing, as places in this box. A hand far outside the shape isn't felt. */
export function playIn(b: { x: number; y: number; w: number; h: number }): Playing {
  stepPlay(); const m = Math.min(b.w, b.h) || 1, hands = handsNow().flatMap((q) => { const p = place ? place(q) : { x: b.x + q.x * b.w, y: b.y + q.y * b.h }; return p ? [{ x: (p.x - b.x) / m, y: (p.y - b.y) / m, s: q.s }] : []; }).filter((q) => q.x > -0.3 && q.y > -0.3 && q.x < b.w / m + 0.3 && q.y < b.h / m + 0.3);
  return { hands, w: b.w / m, h: b.h / m, hum: humNow(), breath: breathNow() };
}
const ease = (v: number) => { const c = Math.min(1, Math.max(0, v)); return c * c * (3 - 2 * c); };
/** Comes up over half a second and takes the rest to go, so a touch is never a flash. */
export const touchGlow = (age: number) => ease(age / 500) * (1 - ease((age - 900) / (TOUCH_MS - 900)));
export function paintTouch(ctx: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number }, colour: string, t: number, now = performance.now()) {
  const a = rgbOf(colour), two = partner(a), m = Math.min(b.w, b.h), base = ctx.globalAlpha, mix = (k: number) => a.map((v, i) => Math.round(255 * (v + (two[i] - v) * k))).join(",");
  const blob = (x: number, y: number, r: number, k: number, al: number) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r), c = mix(k); g.addColorStop(0, `rgba(${c},${al})`); g.addColorStop(0.5, `rgba(${c},${al * 0.35})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
  // a very faint resting colour, so the wall is never simply off
  ctx.globalAlpha = base; blob(b.x + b.w * (0.5 + 0.12 * Math.sin(t * 0.05)), b.y + b.h * 0.5, Math.max(b.w, b.h) * 0.75, 0.5 + 0.5 * Math.sin(t * 0.04), 0.16);
  ctx.globalCompositeOperation = "screen";
  for (const q of touchesNow(now)) {
    const p = place ? place(q) : { x: b.x + q.x * b.w, y: b.y + q.y * b.h }; if (!p) continue;
    const age = now - q.at, on = touchGlow(age), u = age / TOUCH_MS, k = 0.5 + 0.5 * Math.sin(q.x * 4 + q.y * 3);
    blob(p.x, p.y, m * (0.16 + 0.16 * ease(u)), k, 0.5 * on);
    ctx.strokeStyle = `rgba(${mix(1 - k)},${0.3 * on})`; ctx.lineWidth = m * 0.014; ctx.beginPath(); ctx.arc(p.x, p.y, m * (0.04 + 0.36 * u), 0, Math.PI * 2); ctx.stroke();
  }
}
/** Without a graphics chip, every slow effect falls back to this: two soft colours sliding past each other. */
export function paintSoft(ctx: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number }, colour: string, t: number) {
  const a = rgbOf(colour), two = partner(a), css = (c: number[], k: number) => `rgb(${c.map((v) => Math.round(v * 255 * k)).join(",")})`, s = Math.sin(t * 0.08) * 0.2;
  const g = ctx.createLinearGradient(b.x + b.w * s, b.y, b.x + b.w * (1 + s), b.y + b.h); g.addColorStop(0, css(a, 0.65)); g.addColorStop(1, css(two, 0.5)); ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.w, b.h);
}
/** All quiet: one low, warm, still light. */
export function paintQuiet(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save(); ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = "#050302"; ctx.fillRect(0, 0, w, h);
  const r = Math.hypot(w, h) * 0.6, g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r); g.addColorStop(0, "#5a3616"); g.addColorStop(1, "#1d1008"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.restore();
}
