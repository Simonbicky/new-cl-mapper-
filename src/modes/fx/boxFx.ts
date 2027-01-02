// Looks for real boxes: a colour with light moving round it, a white outline that draws itself, and a box that looks hollow.
// Each knows which way its side faces, so the light agrees on all three sides of a box.
import type { Effect, Pt, Surface } from "../../store/session";
import { rgbOf } from "./shaderFx";

export type Face = NonNullable<Surface["face"]>;
const N: Record<Face, [number, number, number]> = { front: [0, 0, 1], top: [0, 0.94, 0.34], left: [-0.77, 0.1, 0.63], right: [0.77, 0.1, 0.63], round: [0, 0.1, 1], ball: [0, 0.1, 1] };
let face: Face = "front";
export const setFace = (f: Face | undefined) => { face = f ?? "front"; };

export type BoxDraw = { ctx: CanvasRenderingContext2D; b: { x: number; y: number; w: number; h: number }; e: Effect; t: number; pts: Pt[]; W: number; H: number };
const TAU = Math.PI * 2, fr = (v: number) => v - Math.floor(v), clamp = (v: number) => Math.min(1, Math.max(0, v));
const lit = (c: [number, number, number], k: number, a = 1) => `rgba(${c.map((v) => Math.round(255 * Math.min(1, v * k + Math.max(0, k - 1) * 0.35))).join(",")},${a})`;
/** The light going round the room, once every 16 beats. */
export const lightAt = (t: number): [number, number, number] => { const a = (t / 16) * TAU, l: [number, number, number] = [Math.cos(a) * 0.85, 0.45 + 0.35 * Math.sin(a * 2), 0.6], m = Math.hypot(...l); return l.map((v) => v / m) as [number, number, number]; };
/** How much of it lands on a side: 0 in shadow, 1 straight on. */
export const lightOn = (f: Face, t: number) => { const n = N[f], l = lightAt(t), m = Math.hypot(...n); return Math.max(0, (n[0] * l[0] + n[1] * l[1] + n[2] * l[2]) / m); };
/** The outline over 8 beats: draws on, holds, then runs off. Start and end as shares of the way round. */
export function tracePart(t: number): [number, number] { const u = fr(t / 8) * 8, ease = (v: number) => { const c = clamp(v); return c * c * (3 - 2 * c); }; return [ease((u - 6) / 2), ease(u / 2.5)]; }

/** Something round has no one way it faces, so the light is worked out along it. */
function curved(ctx: CanvasRenderingContext2D, b: BoxDraw["b"], c: [number, number, number], t: number, ball: boolean) {
  const l = lightAt(t), at = (x: number, y = 0) => { const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)); return 0.14 + 1.08 * Math.max(0, x * l[0] + y * l[1] + z * l[2]) ** 1.3; };
  if (!ball) { const g = ctx.createLinearGradient(b.x, 0, b.x + b.w, 0); for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, lit(c, at(Math.sin((i / 12 - 0.5) * Math.PI)))); ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.w, b.h); return; }
  const r = Math.min(b.w, b.h) / 2, m = Math.hypot(l[0], l[1]) || 1, tip = Math.atan2(m, l[2]) / (Math.PI / 2), cx = b.x + b.w / 2 + (l[0] / m) * tip * (b.w / 2) * 0.9, cy = b.y + b.h / 2 - (l[1] / m) * tip * (b.h / 2) * 0.9, g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2);
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, lit(c, 0.14 + 1.08 * Math.max(0, Math.cos((i / 8) * Math.PI)) ** 1.3)); ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.w, b.h);
  const s = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.42); s.addColorStop(0, "rgba(255,255,255,.8)"); s.addColorStop(0.35, "rgba(255,255,255,.25)"); s.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = s; ctx.fillRect(b.x, b.y, b.w, b.h);
}

export const BOX_FX = {
  facet: ({ ctx, b, e, t }: BoxDraw) => {
    if (face === "round" || face === "ball") return curved(ctx, b, rgbOf(e.color), t, face === "ball");
    const c = rgbOf(e.color), k = 0.16 + 1.0 * lightOn(face, t) ** 1.3, l = lightAt(t), n = N[face];
    // the light's way across this side, so each side is brighter at the end nearer to it
    const dx = face === "left" || face === "right" ? l[2] * -n[0] : l[0], dy = face === "top" ? 0.5 : -l[1], m = Math.hypot(dx, dy) || 1, R = Math.hypot(b.w, b.h) / 2, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const g = ctx.createLinearGradient(cx - (dx / m) * R, cy - (dy / m) * R, cx + (dx / m) * R, cy + (dy / m) * R);
    g.addColorStop(0, lit(c, k * 0.45)); g.addColorStop(0.55, lit(c, k * 0.85)); g.addColorStop(1, lit(c, k * 1.15)); ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.w, b.h);
    const sx = cx + (dx / m) * b.w * 0.34, sy = cy + (dy / m) * b.h * 0.34, r = Math.min(b.w, b.h) * 0.75, s = ctx.createRadialGradient(sx, sy, 0, sx, sy, r), hot = Math.max(0, k - 0.6) * 0.28;
    s.addColorStop(0, `rgba(255,255,255,${clamp(hot)})`); s.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = s; ctx.fillRect(b.x, b.y, b.w, b.h);
    // edges fall off a little, as they do on a solid thing
    ctx.globalCompositeOperation = "source-atop"; const d = Math.min(b.w, b.h) * 0.2;
    for (const [x0, y0, x1, y1] of [[b.x, 0, b.x + d, 0], [b.x + b.w, 0, b.x + b.w - d, 0], [0, b.y, 0, b.y + d], [0, b.y + b.h, 0, b.y + b.h - d]]) { const q = ctx.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, "rgba(0,0,0,.34)"); q.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = q; ctx.fillRect(b.x, b.y, b.w, b.h); }
  },
  trace: ({ ctx, b, e, t, pts, W, H }: BoxDraw) => {
    const p = pts.map((q) => ({ x: q.x * W, y: q.y * H })), len = p.reduce((a, q, i) => { const n = p[(i + 1) % p.length]; return a + Math.hypot(n.x - q.x, n.y - q.y); }, 0);
    const [from, to] = tracePart(t), base = ctx.globalAlpha, w = Math.max(2.5, Math.min(b.w, b.h) * 0.022);
    const way = () => { ctx.beginPath(); p.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath(); };
    ctx.lineJoin = "miter"; ctx.strokeStyle = e.color; way();
    ctx.globalAlpha = base * 0.16; ctx.lineWidth = w * 2; ctx.stroke(); // never quite goes away, so the box keeps its shape
    if (to > from) { ctx.setLineDash([Math.max(0.01, (to - from) * len), len * 2]); ctx.lineDashOffset = -from * len; for (const [k, a] of [[5, 0.16], [3, 0.3], [2, 1]]) { ctx.globalAlpha = base * a; ctx.lineWidth = w * k; ctx.stroke(); } }
    if (to > 0.01 && to < 0.99) { ctx.strokeStyle = "#ffffff"; ctx.globalAlpha = base; ctx.setLineDash([len * 0.02, len * 2]); ctx.lineDashOffset = -Math.max(0, to - 0.02) * len; ctx.lineWidth = w * 3.4; ctx.stroke(); }
    ctx.setLineDash([]);
  },
  hollow: ({ ctx, b, e, t }: BoxDraw) => {
    const c = rgbOf(e.color), l = lightAt(t), deep = 0.3 + 0.07 * Math.sin((t / 8) * TAU), px = l[0] * 0.05, py = -l[1] * 0.04;
    const o = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]], k = o.map(([x, y]) => [b.x + b.w * (0.5 + px) + (x - b.x - b.w / 2) * (1 - deep * 1.45), b.y + b.h * (0.5 + py) + (y - b.y - b.h / 2) * (1 - deep * 1.45)]);
    // inside walls face inwards: the ceiling looks down, the left wall looks right
    const walls: [number, number, number][] = [[0, -1, 0.2], [-1, 0, 0.2], [0, 1, 0.2], [1, 0, 0.2]];
    walls.forEach((n, i) => {
      const j = (i + 1) % 4, v = 0.12 + 0.95 * Math.max(0, (n[0] * l[0] + n[1] * l[1] + n[2] * l[2]) / 1.02), mo = [(o[i][0] + o[j][0]) / 2, (o[i][1] + o[j][1]) / 2], mk = [(k[i][0] + k[j][0]) / 2, (k[i][1] + k[j][1]) / 2], g = ctx.createLinearGradient(mo[0], mo[1], mk[0], mk[1]);
      g.addColorStop(0, lit(c, v * 1.25)); g.addColorStop(1, lit(c, v * 0.4)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(o[i][0], o[i][1]); ctx.lineTo(o[j][0], o[j][1]); ctx.lineTo(k[j][0], k[j][1]); ctx.lineTo(k[i][0], k[i][1]); ctx.closePath(); ctx.fill();
    });
    const w = k[1][0] - k[0][0], h = k[3][1] - k[0][1], gx = k[0][0] + w * (0.5 - l[0] * 0.35), gy = k[0][1] + h * (0.5 + l[1] * 0.3), g = ctx.createRadialGradient(gx, gy, 0, gx, gy, Math.max(w, h) * 0.8);
    g.addColorStop(0, lit(c, 0.75)); g.addColorStop(1, lit(c, 0.1)); ctx.fillStyle = g; ctx.fillRect(k[0][0], k[0][1], w, h);
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1, Math.min(b.w, b.h) * 0.008); ctx.globalAlpha *= 0.75; ctx.strokeRect(k[0][0], k[0][1], w, h);
    ctx.beginPath(); o.forEach((q, i) => { ctx.moveTo(q[0], q[1]); ctx.lineTo(k[i][0], k[i][1]); }); ctx.stroke(); ctx.lineWidth *= 2.4; ctx.strokeRect(b.x, b.y, b.w, b.h);
  },
};
export type BoxFxId = keyof typeof BOX_FX;
