// Googly eyes for anything. Loose pupils that rattle on the kick, a mouth that sings with the room, and a nap when the band stops.
import { beatHits, liveHits } from "../../live/band";
import { micOn } from "./audio";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2, rnd = (n: number) => { const s = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); }, soft = (v: number) => { const c = Math.min(1, Math.max(0, v)); return c * c * (3 - 2 * c); };
const seedOf = (id: string) => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 9973; return h; };

const NAP = 9000; let heardAt = -1;
/** 0 awake, 1 fast asleep. Only when it's listening: with no mic it can't tell that the music has stopped. */
export function sleepy(listening: boolean, level: number, now: number) { if (!listening || heardAt < 0 || heardAt > now || level > 0.06) heardAt = now; return soft((now - heardAt - NAP) / 1500); }
/** How far the mouth is open: the room's sound, or singing along to the tempo in phrases with a breath between them. */
export function singing(listening: boolean, level: number, t: number) { if (listening) return Math.min(1, Math.max(0, level * 1.5 - 0.06)); const bar = ((t / 4) % 4 + 4) % 4; return bar > 3.4 ? 0 : 0.25 + 0.6 * Math.abs(Math.sin(t * Math.PI * 0.5)) * (0.6 + 0.4 * rnd(Math.floor(t))); }
/** Where a loose pupil sits, –1 to 1 each way and never outside the eye: it looks about, and a kick sends it swinging. */
export function pupil(t: number, now: number, side: number, hits: { age: number; v: number; seed: number }[]) {
  const s = now / 1000 / 2.4, n = Math.floor(s), k = soft((s - n) * 5), look = (i: number) => { const a = rnd(i) * TAU, r = rnd(i + 50) < 0.3 ? 0 : 0.75; return [Math.cos(a) * r, Math.sin(a) * r * 0.7]; }, a = look(n - 1), b = look(n);
  let x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k + 0.15;
  for (const h of hits) { const w = h.v * Math.min(1, h.age * 10) * Math.exp(-h.age * 2.4) * 1.1, p = h.age * 11 + h.seed + side * 1.9; x += Math.cos(p) * w; y += Math.sin(p * 1.13) * w; }
  const m = Math.hypot(x, y); return m > 1 ? { x: x / m, y: y / m } : { x, y };
}
/** Shapes with less room in the middle get smaller faces, a bit lower where the top is a point. */
const ROOM: Record<string, [number, number, number]> = { triangle: [0.58, 0.5, 0.56], rtriangle: [0.62, 0.34, 0.6], diamond: [0.72, 0.5, 0.46], star: [0.55, 0.5, 0.48], star6: [0.66, 0.5, 0.46], heart: [0.85, 0.5, 0.38] };

export function paintGoogly(ctx: Ctx, w: number, h: number, id: string, kind: string, t: number, level: number, now = performance.now()) {
  const ear = micOn(), seed = seedOf(id), nap = sleepy(ear, level, now), open = singing(ear, level, t) * (1 - nap), [k, ux, uy] = ROOM[kind] ?? [1, 0.5, 0.42], R = Math.min(w * 0.215, h * 0.245) * k; if (!(R > 2)) return;
  const sec = now / 1000, blinkAt = (sec + rnd(seed) * 4) % (3.4 + rnd(seed + 1) * 2.5), blink = blinkAt < 0.16 ? Math.abs(blinkAt / 0.08 - 1) : 1, lid = Math.max(0.04, blink * (1 - nap)), hits = liveHits(ear) ?? beatHits(t), jump = Math.max(0, ...hits.map((q) => q.v * Math.exp(-q.age * 5)));
  ctx.save(); ctx.globalCompositeOperation = "source-atop"; ctx.globalAlpha = 1; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.translate(w * ux, h * uy - R * 0.1 * jump * (1 - nap)); ctx.rotate(0.05 * Math.sin(t * Math.PI * 0.5 + seed) * (1 - nap));
  for (const side of [-1, 1]) {
    const big = side < 0 ? 1 : 0.9; ctx.save(); ctx.translate(side * R * 1.06, side < 0 ? 0 : R * 0.06); ctx.scale(big, big);
    if (lid < 0.12) { ctx.strokeStyle = "#ffffff"; ctx.lineWidth = R * 0.3; ctx.beginPath(); ctx.arc(0, -R * 0.35, R * 0.8, 0.35, Math.PI - 0.35); ctx.stroke(); ctx.strokeStyle = "#14101c"; ctx.lineWidth = R * 0.15; ctx.stroke(); }
    else {
      ctx.save(); ctx.scale(1, lid); ctx.fillStyle = "#14101c"; ctx.beginPath(); ctx.arc(0, 0, R * 1.08, 0, TAU); ctx.fill(); const g = ctx.createRadialGradient(-R * 0.25, -R * 0.3, R * 0.1, 0, 0, R); g.addColorStop(0, "#ffffff"); g.addColorStop(0.75, "#f4f4fa"); g.addColorStop(1, "#c9cbdc"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 0.96, 0, TAU); ctx.fill();
      const p = pupil(t, now, side, hits), r = R * 0.52; ctx.translate(p.x * R * 0.42, p.y * R * 0.42); ctx.fillStyle = "#0b0910"; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(-r * 0.34, -r * 0.38, r * 0.24, 0, TAU); ctx.fill(); ctx.restore();
      ctx.strokeStyle = "#14101c"; ctx.lineWidth = R * 0.2; ctx.beginPath(); const up = -R * (1.28 + 0.22 * open + 0.12 * jump); ctx.moveTo(-R * 0.62, up + R * 0.1 * (side < 0 ? 1.6 : 0)); ctx.quadraticCurveTo(0, up - R * 0.28, R * 0.62, up + R * 0.1 * (side < 0 ? 0 : 1.6)); ctx.stroke(); // brows go up when it sings
    }
    ctx.restore();
  }
  const my = R * 1.72, mw = R * (0.85 - 0.16 * open), snore = nap * (0.5 + 0.5 * Math.sin(sec * 1.6)), gape = Math.max(open, snore * 0.28);
  if (gape > 0.1) {
    const mh = R * 0.12 + R * 0.62 * gape, wide = snore ? mw * (1 - 0.6 * nap) : mw; ctx.fillStyle = "#14101c"; ctx.beginPath(); ctx.ellipse(0, my, wide + R * 0.1, mh + R * 0.1, 0, 0, TAU); ctx.fill(); ctx.save(); ctx.beginPath(); ctx.ellipse(0, my, wide, mh, 0, 0, TAU); ctx.fillStyle = "#6d1030"; ctx.fill(); ctx.clip();
    ctx.fillStyle = "#ff6f8d"; ctx.beginPath(); ctx.ellipse(0, my + mh * 0.85, wide * 0.68, mh * 0.62, 0, 0, TAU); ctx.fill(); if (!nap) { ctx.fillStyle = "#ffffff"; ctx.fillRect(-wide * 0.62, my - mh - 1, wide * 1.24, mh * 0.42); } ctx.restore();
  } else { ctx.beginPath(); ctx.arc(0, my - R * 0.55, R * 0.78, 0.5, Math.PI - 0.5); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = R * 0.3; ctx.stroke(); ctx.strokeStyle = "#14101c"; ctx.lineWidth = R * 0.16; ctx.stroke(); }
  if (nap > 0.5) { ctx.textAlign = "center"; ctx.textBaseline = "middle"; for (let i = 0; i < 3; i++) { const u = (sec * 0.3 + i / 3) % 1; ctx.globalAlpha = Math.sin(u * Math.PI) * nap; ctx.font = `900 ${R * (0.4 + 0.55 * u)}px system-ui, sans-serif`; ctx.lineWidth = R * 0.12; ctx.strokeStyle = "#14101c"; ctx.fillStyle = "#ffffff"; const x = R * (1.6 + 0.6 * u + 0.14 * Math.sin(u * 9)), y = -R * (0.5 + 1.1 * u); ctx.strokeText("z", x, y); ctx.fillText("z", x, y); } }
  ctx.restore();
}
