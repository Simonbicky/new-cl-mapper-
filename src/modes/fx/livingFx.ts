// Sensory scenes with living things in them: each one remembers where everything is, and everything notices the person's hands.
// Places are in short sides of the picture, so it looks the same on any shape.
import type { Hand } from "../../live/play";
import { partner, rgbOf, shade } from "./shaderFx";

type Ctx = CanvasRenderingContext2D; type Box = { x: number; y: number; w: number; h: number }; type V = { x: number; y: number };
export type LivingId = "koi" | "meadow" | "silk" | "garden" | "lanterns";
export const LIVING: LivingId[] = ["koi", "meadow", "silk", "garden", "lanterns"];
export const isLiving = (id: string): id is LivingId => (LIVING as string[]).includes(id);
const TAU = Math.PI * 2, rnd = (n: number) => { const s = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };
const ease = (v: number) => { const c = Math.min(1, Math.max(0, v)); return c * c * (3 - 2 * c); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Smooth wandering, -1 to 1. */
const drift = (t: number, n: number) => (Math.sin(t * 0.31 + n * 1.7) + Math.sin(t * 0.17 + n * 4.3) + Math.sin(t * 0.47 + n * 2.9)) / 3;
const css = (c: number[], k = 1, a = 1) => `rgba(${c.map((v) => Math.round(Math.min(1, Math.max(0, v * k)) * 255)).join(",")},${a})`;
const blend = (a: number[], b: number[], k: number) => a.map((v, i) => mix(v, b[i], k));

const glows = new Map<string, HTMLCanvasElement | null>();
/** A soft round light, made once for each colour and stamped. */
function glow(ctx: Ctx, c: number[], x: number, y: number, r: number, a: number, sy = 1) {
  const key = c.map((v) => Math.round(v * 15)).join();
  if (!glows.has(key)) {
    if (glows.size > 60) glows.clear();
    const s = document.createElement("canvas"); s.width = s.height = 64; const g = s.getContext("2d");
    if (g) { const f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, css(blend(c, [1, 1, 1], 0.55))); f.addColorStop(0.16, css(c, 1, 0.75)); f.addColorStop(0.45, css(c, 1, 0.2)); f.addColorStop(1, css(c, 1, 0)); g.fillStyle = f; g.fillRect(0, 0, 64, 64); }
    glows.set(key, g ? s : null);
  }
  const s = glows.get(key); if (!s || a <= 0.003) return;
  const was = ctx.globalAlpha; ctx.globalAlpha = was * Math.min(1, a); ctx.drawImage(s, x - r, y - r * sy, r * 2, r * 2 * sy); ctx.globalAlpha = was;
}
const sky = (ctx: Ctx, w: number, h: number, stops: [number, string][]) => { const g = ctx.createLinearGradient(0, 0, 0, h); stops.forEach(([k, c]) => g.addColorStop(k, c)); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); };

type Fish = { p: V; a: number; v: number; len: number; spine: V[]; n: number; ph: number };
type Fly = { p: V; v: V; n: number };
type Flower = { x: number; y: number; n: number; born: number; root: number };
type Lamp = { x: number; y: number; n: number; z: number; in: number };
type World = { /** Its own clock, the one it was last given, and real time (ms). */ t: number; given: number; real: number; seen: number; w: number; h: number; fish?: Fish[]; flies?: Fly[]; pic?: HTMLCanvasElement | null; fade: number; flowers?: Flower[]; lamps?: Lamp[]; next: number; count: number; lastAt?: V };
const worlds = new Map<string, World>();
const LIFE = 24;

/** The nearest hand and how strongly it's felt. */
function pull(p: V, hands: Hand[], reach: number) { let best: Hand | null = null, k = 0; for (const h of hands) { const f = h.s * Math.exp(-((p.x - h.x) ** 2 + (p.y - h.y) ** 2) / (reach * reach)); if (f > k) { k = f; best = h; } } return { to: best, k }; }

function koi(ctx: Ctx, o: World, dt: number, hands: Hand[], c: number[], hum: number) {
  const { w, h, t } = o;
  o.fish ??= Array.from({ length: Math.round(Math.min(12, 6 + w * 2.4)) }, (_, n) => { const p = { x: rnd(n) * w, y: rnd(n + 40) * h }, a = rnd(n + 9) * TAU, len = 0.2 + 0.13 * rnd(n + 3); return { p, a, v: 0.05, len, n, ph: n * 2, spine: Array.from({ length: 13 }, (_, i) => ({ x: p.x - Math.cos(a) * len * i / 12, y: p.y - Math.sin(a) * len * i / 12 })) }; });
  ctx.fillStyle = "rgba(4,30,38,0.66)"; ctx.fillRect(0, 0, w, h);
  for (const hnd of hands) for (let i = 0; i < 3; i++) { const u = (t * 0.28 + i / 3) % 1; ctx.strokeStyle = `rgba(200,255,245,${0.3 * hnd.s * (1 - u) * ease(u * 5)})`; ctx.lineWidth = 0.006; ctx.beginPath(); ctx.ellipse(hnd.x, hnd.y, 0.04 + u * 0.26, 0.036 + u * 0.24, 0, 0, TAU); ctx.stroke(); }
  for (const f of o.fish) {
    const near = pull(f.p, hands, 1.1); let want = f.a + drift(t * 1.3, f.n * 3.1) * 0.7, sp = 0.055 + 0.03 * rnd(f.n + 7) + 0.03 * hum;
    if (near.to) { const dx = near.to.x + Math.cos(f.n * 2.4) * 0.15 - f.p.x, dy = near.to.y + Math.sin(f.n * 2.4) * 0.15 - f.p.y, far = Math.hypot(dx, dy); const at = Math.atan2(dy, dx) + (far < 0.12 ? 1.1 : 0); want = f.a + mix(want - f.a, Math.atan2(Math.sin(at - f.a), Math.cos(at - f.a)), Math.min(1, near.k * 1.6)); sp += near.k * 0.16 * Math.min(1, far * 4); }
    for (const g of o.fish) if (g !== f) { const dx = f.p.x - g.p.x, dy = f.p.y - g.p.y, d = Math.hypot(dx, dy); if (d < 0.2 && d > 0) { const at = Math.atan2(dy, dx); want += Math.sin(at - f.a) * (1 - d / 0.2) * 1.5; } }
    const m = 0.14, wall = { x: f.p.x < m ? 1 : f.p.x > w - m ? -1 : 0, y: f.p.y < m ? 1 : f.p.y > h - m ? -1 : 0 };
    if (wall.x || wall.y) { const at = Math.atan2(wall.y || Math.sin(f.a) * 0.3, wall.x || Math.cos(f.a) * 0.3); want = f.a + Math.atan2(Math.sin(at - f.a), Math.cos(at - f.a)) * 1.3; }
    f.a += Math.max(-0.85, Math.min(0.85, want - f.a)) * dt; f.v += (sp - f.v) * Math.min(1, dt * 1.2); f.ph += dt * (1.6 + f.v * 26);
    const head = f.a + Math.sin(f.ph) * 0.12; f.p.x = Math.min(w + 0.1, Math.max(-0.1, f.p.x + Math.cos(head) * f.v * dt)); f.p.y = Math.min(h + 0.1, Math.max(-0.1, f.p.y + Math.sin(head) * f.v * dt));
    f.spine[0] = { ...f.p }; const gap = f.len / 12; for (let i = 1; i < 13; i++) { const a = f.spine[i - 1], b = f.spine[i], d = Math.hypot(b.x - a.x, b.y - a.y) || 1; f.spine[i] = { x: a.x + (b.x - a.x) / d * gap, y: a.y + (b.y - a.y) / d * gap }; }
  }
  const WIDE = [0.35, 0.72, 0.93, 1, 0.98, 0.9, 0.78, 0.64, 0.5, 0.37, 0.25, 0.16, 0.1];
  const body = (f: Fish, ox: number, oy: number) => { const s = f.spine.map((p, i) => { const q = f.spine[Math.min(12, i + 1)], r = f.spine[Math.max(0, i - 1)], a = Math.atan2(r.y - q.y, r.x - q.x), sway = Math.sin(f.ph - i * 0.55) * f.len * 0.045 * (i / 12) ** 1.5, x = p.x - Math.sin(a) * sway + ox, y = p.y + Math.cos(a) * sway + oy; return { x, y, a, r: WIDE[i] * f.len * 0.115 }; }); return s; };
  const outline = (s: ReturnType<typeof body>) => { const L = s.map((q) => ({ x: q.x - Math.sin(q.a) * q.r, y: q.y + Math.cos(q.a) * q.r })), R = s.map((q) => ({ x: q.x + Math.sin(q.a) * q.r, y: q.y - Math.cos(q.a) * q.r })).reverse(), all = [...L, ...R]; ctx.beginPath(); ctx.moveTo(all[0].x, all[0].y); for (let i = 0; i < all.length; i++) { const a = all[i], b = all[(i + 1) % all.length]; ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2); } const n = s[0]; ctx.closePath(); return n; };
  for (const f of o.fish) { outline(body(f, 0.022, 0.034)); ctx.fillStyle = "rgba(0,10,14,0.35)"; ctx.fill(); }
  for (const f of o.fish) {
    const s = body(f, 0, 0), L = f.len, white = [1, 0.95, 0.88], main = f.n % 4 === 3 ? [0.98, 0.78, 0.3] : c, lit = 0.86 + 0.14 * pull(f.p, hands, 0.5).k;
    const fin = (i: number, side: number, len: number) => { const q = s[i], a = q.a + side * (1.75 + 0.14 * Math.sin(f.ph * 0.6 + i)), x = q.x - Math.sin(q.a) * q.r * side * 0.8, y = q.y + Math.cos(q.a) * q.r * side * 0.8; ctx.fillStyle = css(blend(white, main, 0.35), lit, 0.42); ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * len, y + Math.sin(a) * len, x + Math.cos(a + side * 0.75) * len * 0.95, y + Math.sin(a + side * 0.75) * len * 0.95); ctx.quadraticCurveTo(x + Math.cos(a + side * 1.1) * len * 0.4, y + Math.sin(a + side * 1.1) * len * 0.4, x, y); ctx.fill(); };
    for (const sd of [-1, 1]) { fin(3, sd, L * 0.22); fin(7, sd, L * 0.13); }
    const q = s[12], back = q.a + Math.PI + Math.sin(f.ph - 7.2) * 0.35; ctx.fillStyle = css(blend(white, main, 0.5), lit, 0.5);
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s[11].x, s[11].y); ctx.quadraticCurveTo(q.x + Math.cos(back + sd * 0.75) * L * 0.15, q.y + Math.sin(back + sd * 0.75) * L * 0.15, q.x + Math.cos(back + sd * 0.55) * L * 0.27, q.y + Math.sin(back + sd * 0.55) * L * 0.27); ctx.quadraticCurveTo(q.x + Math.cos(back - sd * 0.05) * L * 0.15, q.y + Math.sin(back - sd * 0.05) * L * 0.15, s[11].x, s[11].y); ctx.fill(); }
    ctx.save(); outline(s); ctx.fillStyle = css(f.n % 4 === 3 ? main : white, 0.94 * lit); ctx.fill(); ctx.clip();
    if (f.n % 4 !== 3) for (let i = 0; i < 4; i++) { const m = s[1 + i * 3 - (i && f.n % 2)], r = L * (0.06 + 0.055 * rnd(f.n * 7 + i)); ctx.fillStyle = css(f.n % 3 === 1 && i === 2 ? [0.1, 0.1, 0.13] : main, lit); ctx.beginPath(); ctx.ellipse(m.x - Math.sin(m.a) * L * 0.03 * (rnd(i + f.n) - 0.5), m.y, r * 1.35, r, m.a, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = "rgba(255,255,255,0.3)"; ctx.lineWidth = L * 0.03; ctx.lineCap = "round"; ctx.beginPath(); s.slice(1, 9).forEach((m, i) => (i ? ctx.lineTo(m.x, m.y) : ctx.moveTo(m.x, m.y))); ctx.stroke(); ctx.restore();
    const e = s[1]; ctx.fillStyle = "#12100f"; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(e.x - Math.sin(e.a) * e.r * 0.68 * sd, e.y + Math.cos(e.a) * e.r * 0.68 * sd, L * 0.014, 0, TAU); ctx.fill(); }
  }
  for (let i = 0; i < 5; i++) { // lily pads float over the fish
    const x = (i < 3 ? 0.06 + 0.17 * i : w - 0.12 - 0.16 * (i - 3)) + 0.012 * drift(t, i), y = (i < 3 ? h - 0.08 - 0.06 * rnd(i) : 0.1 + 0.08 * (i - 3)) + 0.012 * drift(t, i + 9), r = 0.07 + 0.05 * rnd(i + 2), a = rnd(i) * TAU + t * 0.01 + 0.06 * drift(t, i + 4);
    ctx.fillStyle = "rgba(0,12,14,0.35)"; ctx.beginPath(); ctx.arc(x + 0.016, y + 0.024, r, 0, TAU); ctx.fill();
    const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "#5f9d58"); g.addColorStop(1, "#245a3c"); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, a + 0.28, a + TAU - 0.1); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(190,230,160,0.2)"; ctx.lineWidth = 0.003; for (let j = 1; j < 9; j++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a + 0.28 + j * 0.62) * r * 0.9, y + Math.sin(a + 0.28 + j * 0.62) * r * 0.9); ctx.stroke(); }
    if (i % 2 === 0) for (let j = 0; j < 12; j++) { const b = j / 12 * TAU + a, l = r * (j % 2 ? 0.34 : 0.48); ctx.fillStyle = j % 2 ? "#ffe3ee" : "#f5a9c4"; ctx.beginPath(); ctx.ellipse(x + Math.cos(b) * l * 0.5, y + Math.sin(b) * l * 0.5, l * 0.5, l * 0.2, b, 0, TAU); ctx.fill(); }
  }
}

function fireflies(ctx: Ctx, o: World, dt: number, hands: Hand[], c: number[], hum: number) {
  const { w, h, t } = o, warm = c;
  sky(ctx, w, h, [[0, "#050b1a"], [0.55, "#0a1f2c"], [1, "#0d2a24"]]);
  for (let i = 0; i < 46; i++) { ctx.fillStyle = `rgba(220,232,255,${0.18 + 0.25 * rnd(i + 70)})`; ctx.beginPath(); ctx.arc(rnd(i) * w, rnd(i + 30) * h * 0.55, 0.0015 + 0.0015 * rnd(i + 5), 0, TAU); ctx.fill(); }
  glow(ctx, [0.75, 0.85, 1], w * 0.8, h * 0.2, 0.3, 0.3); ctx.fillStyle = "#dfe8f5"; ctx.beginPath(); ctx.arc(w * 0.8, h * 0.2, 0.045, 0, TAU); ctx.fill();
  for (const [lv, col] of [[0.6, "#0a1c22"], [0.72, "#071519"]] as const) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, h); for (let x = 0; x <= w + 0.02; x += 0.02) { const n = x * 7 + lv * 30; ctx.lineTo(x, h * lv - 0.05 * Math.abs(Math.sin(n * 0.7)) - 0.035 * Math.abs(Math.sin(n * 1.9 + 1)) - 0.02 * Math.abs(Math.sin(n * 4.3))); } ctx.lineTo(w, h); ctx.fill(); }
  o.flies ??= Array.from({ length: Math.round(Math.min(95, 38 + w * 26)) }, (_, n) => ({ p: { x: rnd(n) * w, y: h * (0.3 + 0.65 * rnd(n + 60)) }, v: { x: 0, y: 0 }, n }));
  ctx.globalCompositeOperation = "lighter";
  for (const f of o.flies) {
    const near = pull(f.p, hands, 0.9); let ax = drift(t * 2.2, f.n) * 0.06, ay = drift(t * 2, f.n + 50) * 0.05 + (h * (0.35 + 0.55 * rnd(f.n + 60)) - f.p.y) * 0.02;
    if (near.to) { const r = 0.07 + 0.27 * Math.sqrt(rnd(f.n + 2)), a = t * (0.5 + 0.5 * rnd(f.n)) * (f.n % 2 ? 1 : -1) + f.n; ax += (near.to.x + Math.cos(a) * r - f.p.x) * near.k * 1.5; ay += (near.to.y + Math.sin(a) * r * 0.85 - f.p.y) * near.k * 1.5; }
    f.v.x += (ax - f.v.x * 0.9) * dt * 2; f.v.y += (ay - f.v.y * 0.9) * dt * 2; f.p.x = (f.p.x + f.v.x * dt + w + 0.1) % (w + 0.1); f.p.y = Math.min(h * 0.98, Math.max(0.02, f.p.y + f.v.y * dt));
    const on = 0.5 + 0.5 * Math.sin(t * (0.55 + 0.35 * rnd(f.n + 8)) + f.n * 2.4), lit = mix(on * on, 1, Math.min(1, near.k * 0.8 + hum * 0.8)), sz = 0.6 + 0.8 * rnd(f.n + 4);
    glow(ctx, f.n % 5 ? warm : blend(warm, [0.6, 1, 0.7], 0.6), f.p.x, f.p.y, 0.05 * sz, (0.1 + 0.8 * lit) * (1 - 0.35 * near.k));
  }
  for (const hnd of hands) glow(ctx, warm, hnd.x, hnd.y, 0.38, 0.16 * hnd.s);
  ctx.globalCompositeOperation = "source-over"; ctx.lineCap = "round";
  for (let i = 0; i < w * 95; i++) { const x = (i + rnd(i)) / 95, l = 0.07 + 0.15 * rnd(i + 11) ** 2, near = pull({ x, y: h - l }, hands, 0.3), s = 0.03 * drift(t * 1.3 + x * 2, 1) + 0.014 * drift(t * 2, i) + (near.to ? Math.sign(x - near.to.x) * near.k * 0.04 : 0); ctx.strokeStyle = i % 3 ? "#051311" : "#0b2a20"; ctx.lineWidth = 0.004 + 0.003 * rnd(i); ctx.beginPath(); ctx.moveTo(x, h + 0.01); ctx.quadraticCurveTo(x, h - l * 0.6, x + s * (l * 7), h - l); ctx.stroke(); }
}

function silk(ctx: Ctx, o: World, dt: number, hands: Hand[], c: number[], hum: number, size: number) {
  const { w, h, t } = o, two = partner(c as [number, number, number]), three = blend(c, [1, 0.75, 0.45], 0.65), N = 600, px = Math.min(760, size) / Math.max(w, h);
  if (!o.pic) { o.pic = document.createElement("canvas"); o.pic.width = Math.max(8, Math.round(w * px)); o.pic.height = Math.max(8, Math.round(h * px)); }
  o.flies ??= Array.from({ length: N }, (_, n) => ({ p: { x: rnd(n) * w, y: rnd(n + 500) * h }, v: { x: 0, y: 0 }, n }));
  const g = o.pic.getContext("2d"), k = o.pic.width / w;
  sky(ctx, w, h, [[0, css(c, 0.05)], [1, css(two, 0.07)]]);
  if (!g) return;
  o.fade += dt; if (o.fade > 0.1) { g.globalCompositeOperation = "destination-out"; g.fillStyle = `rgba(0,0,0,${Math.min(0.5, o.fade * 1.05)})`; g.fillRect(0, 0, o.pic.width, o.pic.height); o.fade = 0; }
  g.globalCompositeOperation = "lighter"; g.lineCap = "butt";
  // the slope of smooth hills, turned sideways: threads follow it for ever without bunching up
  const hill = (x: number, y: number) => Math.sin(x * 2.6 + t * 0.1) * Math.cos(y * 3.1 - t * 0.08) + 0.6 * Math.sin((x + y) * 3.3 + t * 0.07) + 0.35 * Math.sin(x * 6.1 - y * 4.7 + t * 0.12);
  for (const f of o.flies) {
    const e = 0.01, at = hill(f.p.x, f.p.y), near = pull(f.p, hands, 0.5); let vx = (hill(f.p.x, f.p.y + e) - at) / e * 0.032 + 0.012, vy = -(hill(f.p.x + e, f.p.y) - at) / e * 0.032;
    if (near.to) { const dx = f.p.x - near.to.x, dy = f.p.y - near.to.y, d = Math.hypot(dx, dy) || 1, inn = (0.05 + 0.3 * rnd(f.n + 17) - d) * 0.9; vx = mix(vx, -dy / d * 0.24 + dx / d * inn, near.k); vy = mix(vy, dx / d * 0.24 + dy / d * inn, near.k); }
    f.v.x += (vx - f.v.x) * Math.min(1, dt * 2.4); f.v.y += (vy - f.v.y) * Math.min(1, dt * 2.4);
    const x = f.p.x + f.v.x * dt * (1 + hum), y = f.p.y + f.v.y * dt * (1 + hum), q = f.n / N, col = q < 0.45 ? c : q < 0.8 ? two : three;
    if (dt > 0) { g.strokeStyle = css(blend(col, [1, 1, 1], 0.12 + 0.25 * near.k), 1, 0.34 + 0.12 * near.k + 0.14 * hum); g.lineWidth = (0.0022 + 0.0042 * rnd(f.n + 3)) * k; g.beginPath(); g.moveTo(f.p.x * k, f.p.y * k); g.lineTo(x * k, y * k); g.stroke(); }
    f.p.x = x; f.p.y = y; if (x < -0.05 || x > w + 0.05 || y < -0.05 || y > h + 0.05) { o.count++; f.p = { x: rnd(o.count + f.n) * w, y: rnd(o.count * 1.3 + f.n) * h }; f.v = { x: 0, y: 0 }; }
  }
  ctx.globalCompositeOperation = "lighter"; ctx.drawImage(o.pic, 0, 0, w, h); for (const hnd of hands) glow(ctx, c, hnd.x, hnd.y, 0.3, 0.14 * hnd.s); ctx.globalCompositeOperation = "source-over";
}

function garden(ctx: Ctx, o: World, dt: number, hands: Hand[], c: number[], hum: number) {
  const { w, h, t } = o, two = partner(c as [number, number, number]), cols = [c, two, blend(c, [1, 0.8, 0.45], 0.75), blend(two, [1, 1, 1], 0.45)];
  sky(ctx, w, h, [[0, "#0a0b22"], [0.6, "#15163a"], [1, "#12291f"]]);
  o.flowers ??= [0.5, 0.16, 0.82, 0.34, 0.66, 0.07, 0.93].map((k, n) => ({ x: k * w, y: h * (0.34 + 0.34 * rnd(n + 5)), n, born: t - 15 + n * 2.3, root: k * w + (rnd(n) - 0.5) * 0.1 })); if (!o.count) o.count = 10;
  const plant = (x: number, y: number) => { if (o.flowers!.length >= 18) { const old = o.flowers![0], age = t - old.born; if (age < 7) return; if (age < LIFE - 4) old.born = t - LIFE + 4; } o.count++; o.flowers!.push({ x, y: Math.min(h - 0.12, y), n: o.count, born: t, root: x + (rnd(o.count) - 0.5) * 0.16 }); }; // the oldest folds early to make room
  o.next -= dt;
  const hand = hands.find((q) => q.s > 0.35);
  if (hand && o.next < 4.4 && (!o.lastAt || Math.hypot(hand.x - o.lastAt.x, hand.y - o.lastAt.y) > 0.09 || o.next < 3)) { plant(hand.x, hand.y); o.lastAt = { x: hand.x, y: hand.y }; o.next = 5.6; }
  else if (o.next <= 0 && o.flowers.length < 9) { plant(w * rnd(o.count + 1), h * (0.35 + 0.35 * rnd(o.count + 2))); o.next = 2.8; }
  if (!hand) o.lastAt = undefined;
  o.flowers = o.flowers.filter((f) => t - f.born < LIFE).sort((a, b) => a.born - b.born);
  ctx.globalCompositeOperation = "lighter"; for (const q of hands) glow(ctx, [0.6, 0.75, 1], q.x, q.y, 0.3, 0.2 * q.s); glow(ctx, [0.25, 0.5, 0.4], w / 2, h * 1.1, Math.max(w, h) * 0.7, 0.35, 0.4); ctx.globalCompositeOperation = "source-over";
  for (const [n, l, col] of [[70, 0.1, "#0f2a26"], [55, 0.07, "#1b4537"]] as const) { ctx.strokeStyle = col; ctx.lineCap = "round"; ctx.lineWidth = 0.006; for (let i = 0; i < w * n; i++) { const x = (i + rnd(i + n)) / n, q = l * (0.5 + rnd(i + 3 * n)); ctx.beginPath(); ctx.moveTo(x, h + 0.01); ctx.quadraticCurveTo(x, h - q * 0.5, x + 0.025 * drift(t * 1.4 + x * 2, n) + 0.02 * (rnd(i) - 0.5), h - q); ctx.stroke(); } }
  for (let i = 0; i < 26; i++) glow(ctx, cols[i % 4], rnd(i + 90) * w + 0.03 * drift(t, i), h * (0.25 + 0.72 * rnd(i + 44)) + 0.03 * drift(t, i + 30), 0.012 + 0.02 * rnd(i), 0.28 + 0.2 * drift(t, i + 7));
  for (const f of o.flowers) {
    const age = t - f.born, up = ease(age / 4), open = ease((age - 2.8) / 3) * (1 - ease((age - LIFE + 4) / 3.6)), gone = ease((age - LIFE + 1.8) / 1.8), sway = 0.03 * drift(t * 1.5, f.n) + (() => { const p = pull(f, hands, 0.4); return p.to ? (p.to.x - f.x) * p.k * 0.25 : 0; })();
    const x = f.x + sway, y = mix(h + 0.02, f.y, up), mx = mix(f.root, x, 0.35) + 0.05 * (rnd(f.n + 3) - 0.5), my = mix(h, y, 0.6), col = cols[f.n % 4], a = 1 - gone;
    ctx.globalAlpha = a; ctx.lineCap = "round"; const sg = ctx.createLinearGradient(0, h, 0, y); sg.addColorStop(0, "#12352a"); sg.addColorStop(1, "#4fae7c"); ctx.strokeStyle = sg; ctx.lineWidth = 0.009; ctx.beginPath(); ctx.moveTo(f.root, h + 0.01); ctx.quadraticCurveTo(mx, my, x, y); ctx.stroke();
    for (const [u, sd] of [[0.35, 1], [0.55, -1], [0.72, 1]] as const) { const q = ease((up - u * 0.7) * 3.4), lx = (1 - u) ** 2 * f.root + 2 * (1 - u) * u * mx + u * u * x, ly = (1 - u) ** 2 * h + 2 * (1 - u) * u * my + u * u * y, l = 0.085 * q * (1.2 - u * 0.6), an = -0.55 + 0.08 * drift(t, f.n + u * 9); ctx.fillStyle = "#2f8a61"; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.quadraticCurveTo(lx + sd * l * 0.5, ly + an * l * 1.5, lx + sd * l, ly + an * l); ctx.quadraticCurveTo(lx + sd * l * 0.6, ly + l * 0.1, lx, ly); ctx.fill(); }
    const R = (0.075 + 0.04 * rnd(f.n + 6)) * (1 + 0.1 * hum), petals = [6, 8, 5, 12][f.n % 4], turn = f.n + t * 0.03;
    ctx.globalCompositeOperation = "lighter"; glow(ctx, col, x, y, R * (1.2 + 1.9 * open), (0.2 + 0.3 * open + 0.2 * hum) * a); ctx.globalCompositeOperation = "source-over";
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < petals; i++) { const an = turn + ((i + ring * 0.5) / petals) * TAU, l = R * (ring ? 0.66 : 1) * (0.22 + 0.78 * open) * (1 + 0.035 * Math.sin(t * 0.8 + i + f.n)), wd = l * mix(0.12, petals > 8 ? 0.2 : 0.36, open); ctx.save(); ctx.translate(x, y); ctx.rotate(mix(-Math.PI / 2 + (an % 0.7) - 0.35, an, open)); const pg = ctx.createLinearGradient(0, 0, l, 0); pg.addColorStop(0, css(blend(col, [1, 1, 1], ring ? 0.6 : 0.3), 0.75)); pg.addColorStop(1, css(col, ring ? 1 : 0.8)); ctx.fillStyle = pg; ctx.globalAlpha = a * 0.88; ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(l * 0.3, -wd, l * 0.85, -wd * 1.1, l, 0); ctx.bezierCurveTo(l * 0.85, wd * 1.1, l * 0.3, wd, 0, 0); ctx.fill(); ctx.restore(); }
    ctx.globalAlpha = a; ctx.fillStyle = "#ffe9a8"; ctx.beginPath(); ctx.arc(x, y, R * 0.17 * (0.5 + 0.5 * open), 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = "lighter"; for (let i = 0; i < 4; i++) { const u = (t * 0.07 + rnd(f.n * 3 + i)) % 1; glow(ctx, [1, 0.9, 0.6], x + 0.06 * drift(t * 1.4, f.n + i * 3), y - u * 0.24, 0.011, 0.6 * open * ease(u * 6) * (1 - u)); } ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  }
}

function lanterns(ctx: Ctx, o: World, dt: number, hands: Hand[], c: number[], hum: number) {
  const { w, h, t } = o, lake = h * 0.78; if (!o.count) o.count = 30;
  sky(ctx, w, h, [[0, "#070a1f"], [0.5, "#1c1b45"], [0.78, "#4a2f55"], [0.781, "#15142f"], [1, "#070815"]]);
  for (let i = 0; i < 60; i++) { ctx.fillStyle = `rgba(230,235,255,${0.15 + 0.35 * rnd(i + 70)})`; ctx.beginPath(); ctx.arc(rnd(i) * w, rnd(i + 30) * h * 0.5, 0.0014 + 0.0016 * rnd(i + 5), 0, TAU); ctx.fill(); }
  for (const [lv, col, n] of [[0.68, "#2a2148", 2], [0.74, "#17142f", 5]] as const) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, lake); for (let x = 0; x <= w + 0.03; x += 0.03) ctx.lineTo(x, h * lv - 0.05 * Math.sin(x * 2.1 + n) - 0.03 * Math.sin(x * 4.7 + n * 3)); ctx.lineTo(w, lake); ctx.fill(); }
  o.lamps ??= Array.from({ length: Math.round(Math.min(20, 9 + w * 4)) }, (_, n) => ({ x: rnd(n) * w, y: rnd(n + 20) * lake * 1.1, n, z: 0.25 + 0.75 * rnd(n + 7), in: 1 }));
  o.next -= dt; const hand = hands.find((q) => q.s > 0.35);
  const add = (x: number, y: number, z: number) => { o.count++; o.lamps!.push({ x, y, n: o.count, z, in: 0 }); };
  if (hand && o.next < 4.2) { add(hand.x + 0.16 * (rnd(o.count) - 0.5), Math.min(hand.y, lake - 0.02), 0.6 + 0.4 * rnd(o.count + 8)); o.next = 6.6; } else if (o.next <= 0 && o.lamps.length < 24) { add(w * rnd(o.count), lake + 0.02, 0.3 + 0.5 * rnd(o.count + 1)); o.next = 6.6; }
  o.lamps = o.lamps.filter((l) => l.y > -0.25).sort((a, b) => a.z - b.z); if (o.lamps.length > 34) o.lamps.shift();
  for (const l of o.lamps) {
    const near = pull(l, hands, 0.45); l.in = Math.min(1, l.in + dt / 2.5); l.y -= dt * (0.012 + 0.02 * l.z) * (1 + hum * 1.2); l.x += dt * (drift(t, l.n) * 0.014 + (near.to ? (near.to.x - l.x) * near.k * 0.06 : 0)); if (near.to) l.y += dt * (near.to.y - l.y) * near.k * 0.04;
    const s = 0.022 + 0.07 * l.z, a = ease(l.in) * Math.min(1, (l.y + 0.25) / 0.2), lit = 0.72 + 0.08 * drift(t * 2, l.n) + 0.2 * Math.max(near.k, hum), col = blend(c, [1, 0.45, 0.25], 0.4 * rnd(l.n + 1)), tip = 0.07 * drift(t * 1.2, l.n + 4);
    ctx.globalCompositeOperation = "lighter"; glow(ctx, col, l.x, l.y, s * 3.6, 0.34 * a * lit); const ry = lake + (lake - l.y) * 0.24; if (ry < h) glow(ctx, col, l.x + 0.005 * Math.sin(t * 0.9 + l.n), ry, s * 1.1, 0.26 * a * lit * (1 - (ry - lake) / (h - lake)), 2.4); ctx.globalCompositeOperation = "source-over";
    ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(tip); ctx.globalAlpha = a; const g = ctx.createLinearGradient(0, -s * 1.15, 0, s * 1.1); g.addColorStop(0, css(col, 0.5 * lit)); g.addColorStop(0.6, css(col, lit)); g.addColorStop(1, css(blend(col, [1, 0.95, 0.75], 0.75), lit * 1.1)); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-s * 0.62, s); ctx.bezierCurveTo(-s * 0.9, s * 0.1, -s * 0.95, -s * 0.9, -s * 0.5, -s * 1.1); ctx.quadraticCurveTo(0, -s * 1.3, s * 0.5, -s * 1.1); ctx.bezierCurveTo(s * 0.95, -s * 0.9, s * 0.9, s * 0.1, s * 0.62, s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = css(col, 0.35, 0.35); ctx.lineWidth = s * 0.03; for (const q of [-0.32, 0.32]) { ctx.beginPath(); ctx.moveTo(s * q * 1.1, -s * 1.17); ctx.quadraticCurveTo(s * q * 1.9, -s * 0.1, s * q, s); ctx.stroke(); } ctx.fillStyle = css(col, 0.25); ctx.fillRect(-s * 0.63, s * 0.96, s * 1.26, s * 0.09); ctx.restore();
  }
}

/** Paint a living scene. hands are already in short sides of this box. key keeps a picture's little world apart from the show's. */
export function paintLiving(ctx: Ctx, id: LivingId, b: Box, colour: string, t: number, hands: Hand[], hum: number, now = performance.now(), key = "") {
  const k = Math.min(b.w, b.h); if (!(k > 1)) return;
  const w = b.w / k, h = b.h / k, name = `${key}${id}${w.toFixed(1)}x${h.toFixed(1)}`;
  let o = worlds.get(name);
  if (!o) { if (worlds.size > 14) { const old = [...worlds].sort((p, q) => p[1].seen - q[1].seen)[0]; worlds.delete(old[0]); } o = { t, given: t, real: now, seen: now, w, h, fade: 0, next: 5, count: 0 }; worlds.set(name, o); }
  // even when movement is set to still, things near a hand may stir
  const real = Math.min(0.1, Math.max(0, (now - o.real) / 1000)), strong = hands.reduce((a, q) => Math.max(a, q.s), 0), dt = Math.max(Math.min(0.1, Math.max(0, t - o.given)), real * 0.45 * strong);
  o.real = now; o.seen = now; o.given = t; o.t += dt; o.w = w; o.h = h;
  const c = rgbOf(colour);
  ctx.save(); ctx.globalCompositeOperation = "source-over"; // these are whole pictures, not light to add
  if (id === "koi" && !shade(ctx, "water", b, "#1d8c86", o.t * 0.35, 0.75, { hands, w, h, hum: 0, breath: null })) { ctx.fillStyle = "#0b3f40"; ctx.fillRect(b.x, b.y, b.w, b.h); }
  const dots = Math.max(b.w, b.h) * (Math.abs(ctx.getTransform?.()?.a) || 1);
  ctx.translate(b.x, b.y); ctx.scale(k, k);
  if (id === "koi") koi(ctx, o, dt, hands, c, hum); else if (id === "meadow") fireflies(ctx, o, dt, hands, c, hum); else if (id === "silk") silk(ctx, o, dt, hands, c, hum, dots); else if (id === "garden") garden(ctx, o, dt, hands, c, hum); else lanterns(ctx, o, dt, hands, c, hum);
  ctx.restore();
}
export const forgetWorlds = (key: string) => { for (const k of worlds.keys()) if (k.startsWith(key)) worlds.delete(k); };
