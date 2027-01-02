// Hit pads: big one-off moments thrown over whatever is showing. Hold one for as long as it's wanted.
import { addHit, band, C1, C2 } from "./band";
import { listen } from "./bus";
import { sensoryOn } from "./sensory";

export type PadId = "confetti" | "drop" | "kick";
export const PADS: { id: PadId; label: string; icon: PadId; hint: string }[] = [
  { id: "confetti", label: "Confetti", icon: "confetti", hint: "Tap or hold" }, { id: "drop", label: "The drop", icon: "drop", hint: "Hold, then let go" }, { id: "kick", label: "Big hit", icon: "kick", hint: "Tap" },
];
export const isPad = (v: unknown): v is PadId => PADS.some((p) => p.id === v);
type State = { on: number; off: number | null };
const MAX = 12000; // a remote that drops out mid-hold must not leave the wall black
const TAIL: Record<PadId, number> = { confetti: 4500, drop: 1600, kick: 1100 };
const pads = new Map<PadId, State>();
export function press(id: PadId, on: boolean, now = performance.now()) {
  const p = pads.get(id);
  if (on) { if (id === "kick") { addHit(1, now); pads.set(id, { on: now, off: now }); } else if (!p || p.off !== null) pads.set(id, { on: now, off: null }); }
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

/** Over the picture, and only where there are shapes. Backdrops get one big moment between them. */
export function paintPads(ctx: Ctx, w: number, h: number, now = performance.now()) {
  if (!padsBusy(now) || sensoryOn()) return; // no sudden things in a sensory space
  const b = band(), c1 = b.c1 ?? C1, c2 = b.c2 ?? C2, size = Math.min(w, h);
  ctx.save(); ctx.globalCompositeOperation = "source-atop";
  const con = padNow("confetti", now), drop = padNow("drop", now), hit = padNow("kick", now);
  if (con) { // fired from both bottom corners, then it hangs and flutters down; holding keeps the cannons going
    const cols = [c1, c2, "#ffffff", "#ffd76a", "#ff5c7a", "#5cc8ff"], t = con.on / 1000, stop = con.held ? Infinity : t - con.off / 1000;
    for (let i = 0; i < 420; i++) {
      const wait = i < 300 ? rnd(i) * 0.16 : 0.5 + rnd(i) * 2.4, round = 3.6, n = Math.floor((t - wait) / round), a = t - wait - Math.max(0, n) * round; if (t < wait || t - a > stop + 0.25) continue;
      const k = i * 7 + Math.max(0, n) * 1013, side = i % 2 ? 1 : 0, far = 1 - Math.exp(-a * 2.9), vx = (0.1 + 0.62 * rnd(k)) * (side ? -1 : 1), up = (0.45 + 0.75 * rnd(k + 3)) * h, x = (side ? 1.01 : -0.01) * w + vx * far * w + Math.sin(a * 2.1 + k) * size * 0.022, y = h * 1.02 - up * far + h * 0.085 * a * a * (0.7 + 0.6 * rnd(k + 5)), s = size * (0.011 + 0.015 * rnd(k + 7)), flip = Math.cos(a * (5 + 5 * rnd(k + 9)) + k);
      ctx.save(); ctx.globalAlpha = Math.min(1, Math.max(0, (round - a) * 2)); ctx.translate(x, y); ctx.rotate(a * (rnd(k + 2) - 0.5) * 6 + k); ctx.scale(1, flip); ctx.fillStyle = cols[i % cols.length];
      if (i % 5 === 0) { ctx.beginPath(); ctx.arc(0, 0, s * 0.8, 0, TAU); ctx.fill(); } else ctx.fillRect(-s, -s * 0.55, s * 2, s * 1.1); if (flip > 0.86) { ctx.globalAlpha *= 0.7; ctx.fillStyle = "#fff"; ctx.fillRect(-s, -s * 0.55, s * 2, s * 1.1); } ctx.restore();
    }
  }
  if (hit) { // a ring of light thrown out from behind the drums
    const p = Math.min(1, hit.off / TAIL.kick), out = 1 - (1 - p) ** 3, far = Math.hypot(w / 2, h), x = w / 2, y = h * 0.8, r = far * 1.1 * out; ctx.globalCompositeOperation = "source-atop";
    const g = ctx.createRadialGradient(x, y, 0, x, y, far * 0.8); g.addColorStop(0, "#ffffff"); g.addColorStop(0.3, c1); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.globalAlpha = 0.75 * (1 - p) ** 2.4; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.lineCap = "round";
    for (const [c, lw, al] of [[c2, 0.16, 0.45], ["#ffffff", 0.045, 0.95]] as const) { ctx.globalAlpha = al * (1 - p) ** 1.2; ctx.strokeStyle = c; ctx.lineWidth = size * lw * (1 - p * 0.6); ctx.beginPath(); ctx.arc(x, y, Math.max(1, r), 0, TAU); ctx.stroke(); }
    for (let i = 0; i < 48; i++) { const an = (i + rnd(i)) / 48 * TAU, q = r * (0.45 + 0.5 * rnd(i + 60)), l = far * 0.09 * (1 - p); ctx.globalAlpha = (1 - p) ** 1.3; ctx.strokeStyle = i % 3 ? "#ffffff" : c1; ctx.lineWidth = size * 0.012; ctx.beginPath(); ctx.moveTo(x + Math.cos(an) * q, y + Math.sin(an) * q); ctx.lineTo(x + Math.cos(an) * (q + l), y + Math.sin(an) * (q + l)); ctx.stroke(); }
  }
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
