// Hit pads: big one-off moments thrown over whatever is showing. Hold one for as long as it's wanted.
import { canvasFont, fontOf } from "../modes/fx/fonts";
import { addHit, band, breakLeft, C1, C2, clock, names } from "./band";
import { listen } from "./bus";
import { sensoryOn } from "./sensory";

export type PadId = "confetti" | "hearts" | "white" | "drop" | "kick";
export const PADS: { id: PadId; label: string; icon: string; hint: string }[] = [
  { id: "confetti", label: "Confetti", icon: "🎉", hint: "Hold" }, { id: "hearts", label: "Hearts", icon: "💕", hint: "Hold" }, { id: "white", label: "White-out", icon: "⚪", hint: "Tap" },
  { id: "drop", label: "The drop", icon: "💥", hint: "Hold, let go" }, { id: "kick", label: "Drum hit", icon: "🥁", hint: "Tap" },
];
export const isPad = (v: unknown): v is PadId => PADS.some((p) => p.id === v);
type State = { on: number; off: number | null };
const MAX = 12000; // a remote that drops out mid-hold must not leave the wall black
const TAIL: Record<PadId, number> = { confetti: 2600, hearts: 2600, white: 700, drop: 1600, kick: 0 };
const pads = new Map<PadId, State>();
export function press(id: PadId, on: boolean, now = performance.now()) {
  const p = pads.get(id);
  if (on) { if (id === "kick") addHit(1, now); else if (!p || p.off !== null) pads.set(id, { on: now, off: null }); }
  else if (p && p.off === null) pads.set(id, { ...p, off: now });
}
if (typeof window !== "undefined") listen((m) => { if (m.type === "pad") press(m.id, m.on); });
/** How far on a pad is: held, or milliseconds since it was let go. Gone once it has faded. */
export function padNow(id: PadId, now = performance.now()): { held: boolean; on: number; off: number } | null {
  const p = pads.get(id); if (!p) return null;
  const end = p.off ?? (now - p.on > MAX ? p.on + MAX : null);
  if (end !== null && now - end > TAIL[id]) { pads.delete(id); return null; }
  return { held: end === null, on: now - p.on, off: end === null ? 0 : now - end };
}
export const padsBusy = (now = performance.now()) => PADS.some((p) => padNow(p.id, now));

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2, fr = (v: number) => v - Math.floor(v), rnd = (n: number) => fr(Math.sin(n * 12.9898 + 1.7) * 43758.5453);
export const heart = (ctx: Ctx, x: number, y: number, r: number) => { ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 2, y - r * 0.3, x - r * 0.9, y - r * 1.5, x, y - r * 0.45); ctx.bezierCurveTo(x + r * 0.9, y - r * 1.5, x + r * 2, y - r * 0.3, x, y + r); ctx.fill(); };

/** Over one shape's flat picture, and only where that shape is. */
export function paintPads(ctx: Ctx, w: number, h: number, now = performance.now()) {
  if (!padsBusy(now) || sensoryOn()) return; // no sudden things in a sensory space
  const b = band(), c1 = b.c1 ?? C1, c2 = b.c2 ?? C2, size = Math.min(w, h);
  ctx.save(); ctx.globalCompositeOperation = "source-atop";
  const con = padNow("confetti", now), love = padNow("hearts", now), white = padNow("white", now), drop = padNow("drop", now);
  if (con) {
    const cols = [c1, c2, "#ffffff", "#e5484d", "#3e63dd", "#46a758"], t = con.on / 1000;
    ctx.globalAlpha = con.held ? 1 : 1 - con.off / TAIL.confetti;
    for (let i = 0; i < 170; i++) {
      const born = rnd(i) * 1.1, sp = 0.45 + rnd(i * 3.1) * 0.5, a = t - born; // each piece waits its turn, falls, then goes again
      if (a < 0) continue;
      const y = -0.06 + fr(a * sp * 0.5) * 1.15, x = rnd(i * 7.3) + Math.sin(a * 2.4 + i) * 0.025, s = size * (0.012 + rnd(i * 5.7) * 0.018);
      ctx.save(); ctx.translate(x * w, y * h); ctx.rotate(a * 3 + i); ctx.scale(1, Math.cos(a * 6 + i)); ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(-s, -s * 0.55, s * 2, s * 1.1); ctx.restore();
    }
  }
  if (love) {
    const t = love.on / 1000, k = love.held ? 1 : 1 - love.off / TAIL.hearts;
    for (let i = 0; i < 46; i++) {
      const a = t - rnd(i * 2.1) * 1.4; if (a < 0) continue;
      const u = fr(a * (0.25 + rnd(i) * 0.2)), r = size * (0.018 + rnd(i * 4.9) * 0.035);
      ctx.globalAlpha = k * Math.min(1, (1 - u) * 2); ctx.fillStyle = i % 3 ? c2 : "#ff4d7d";
      heart(ctx, (rnd(i * 8.3) + Math.sin(a * 1.5 + i) * 0.03) * w, (1.08 - u * 1.2) * h, r);
    }
  }
  if (white) { ctx.globalAlpha = white.held ? Math.min(1, white.on / 60) : (1 - white.off / TAIL.white) ** 2; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
  if (drop) {
    ctx.fillStyle = "#000"; ctx.globalAlpha = drop.held ? Math.min(1, drop.on / 80) : Math.max(0, 1 - drop.off / 60); ctx.fillRect(0, 0, w, h);
    if (!drop.held) { // the bang
      const p = drop.off / TAIL.drop, far = Math.hypot(w, h);
      ctx.globalAlpha = Math.max(0, 1 - p * 3); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
      ctx.lineCap = "round";
      for (let i = 0; i < 90; i++) {
        const an = rnd(i * 1.3) * TAU, r = far * (1 - (1 - p) ** 3) * (0.3 + rnd(i * 6.1) * 0.6), len = far * 0.06 * (1 - p), x = w / 2 + Math.cos(an) * r, y = h * 0.6 + Math.sin(an) * r;
        ctx.globalAlpha = (1 - p) ** 1.5; ctx.strokeStyle = i % 3 === 0 ? "#fff" : i % 3 === 1 ? c1 : c2; ctx.lineWidth = size * 0.012 * (1 - p * 0.6);
        ctx.beginPath(); ctx.moveTo(x - Math.cos(an) * len, y - Math.sin(an) * len); ctx.lineTo(x, y); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

type Pic = HTMLVideoElement | HTMLImageElement | HTMLCanvasElement | null | undefined;
/** While the band is off: the couple's photos, their names and how long is left. */
export function paintBreak(ctx: Ctx, w: number, h: number, photo: (id: string) => Pic, now = Date.now()) {
  const b = band(), left = breakLeft(b, now) ?? 0, c1 = b.c1 ?? C1, c2 = b.c2 ?? C2, t = now / 1000;
  ctx.save(); ctx.globalCompositeOperation = "source-atop";
  const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = "#07080a"; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 0.28; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const ids = b.photos ?? [], EACH = 8, n = Math.floor(t / EACH), u = (t % EACH) / EACH;
  const show = (k: number, age: number, alpha: number) => {
    const el = photo(ids[((k % ids.length) + ids.length) % ids.length]); if (!el || alpha <= 0) return;
    const iw = "videoWidth" in el ? el.videoWidth : "naturalWidth" in el ? el.naturalWidth : el.width, ih = "videoHeight" in el ? el.videoHeight : "naturalHeight" in el ? el.naturalHeight : el.height;
    if (!iw || !ih) return;
    const s = Math.max(w / iw, h / ih) * (1.02 + age * 0.06);
    ctx.globalAlpha = alpha; ctx.drawImage(el, (w - iw * s) / 2, (h - ih * s) / 2, iw * s, ih * s);
  };
  if (ids.length) { const fade = Math.min(1, u * 6); if (ids.length > 1 && fade < 1) show(n - 1, 1 + u, 1); show(n, u, ids.length > 1 ? fade : 1); ctx.globalAlpha = 0.5; ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h); }
  ctx.globalAlpha = 1; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.shadowColor = "rgba(0,0,0,.7)"; ctx.shadowBlur = h * 0.03;
  const line = (s: string, font: Parameters<typeof canvasFont>[0], y: number, max: number, colour: string) => {
    ctx.font = canvasFont(font, 100); const px = Math.min(max * h, (w * 0.86 * 100) / Math.max(1, ctx.measureText(s).width));
    ctx.font = canvasFont(font, px); ctx.fillStyle = colour; ctx.fillText(s, w / 2, y * h);
  };
  if (b.a?.trim() || b.b?.trim()) line(names(b), "script", 0.17, 0.17 / fontOf("script").size, c2);
  // kept in the top two thirds: the drums are in front of the rest
  if (left > 0) { line("BAND BACK IN", "poster", 0.36, 0.075, "#ffffff"); line(clock(left), "poster", 0.545, 0.24, c1); } else line("HERE WE GO!", "poster", 0.48, 0.22, c1);
  ctx.restore();
}
