// A second set of effects. Each is drawn inside the shape's box, already clipped to the shape. t is in beats.
import type { Effect } from "../../store/session";

type Box = { x: number; y: number; w: number; h: number };
export type Draw = { ctx: CanvasRenderingContext2D; b: Box; e: Effect; t: number; level: number };
const TAU = Math.PI * 2;
const fr = (v: number) => v - Math.floor(v);
const rnd = (n: number) => fr(Math.sin(n * 12.9898 + 4.1) * 43758.5453);
/** The effect's colour at some strength. */
export const tint = (hex: string, a: number) => { const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16) || 0; return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.min(1, Math.max(0, a))})`; };
/** A soft round light. Much cheaper on a phone than a shadow blur. */
const glow = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: string, a = 1) => {
  if (r <= 0 || a <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, tint(c, a)); g.addColorStop(0.4, tint(c, a * 0.4)); g.addColorStop(1, tint(c, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
};
const dot = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); ctx.fill(); };
let noise: HTMLCanvasElement | null = null, curtain: HTMLCanvasElement | null = null;

export const MORE = {
  lasers: ({ ctx, b, e, t }) => {
    const L = Math.hypot(b.w, b.h) * 1.1, lw = Math.max(1.2, Math.min(b.w, b.h) * 0.006);
    ctx.globalCompositeOperation = "lighter";
    for (const side of [0, 1]) for (let i = 0; i < 7; i++) {
      const fan = 0.65 + 0.35 * Math.sin(t * 0.5 + side * 2), up = 0.35 + 0.2 * Math.sin(t * 0.8 + side * 2) + (i / 6) * fan, a = side ? Math.PI + up : -up;
      const x = b.x + side * b.w, y = b.y + b.h;
      for (const [w, o] of [[lw * 5, 0.18], [lw, 0.95]]) { ctx.strokeStyle = tint(e.color, o); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); ctx.stroke(); }
    }
  },
  aurora: ({ ctx, b, e, t }) => {
    // painted tiny, then stretched, which makes the curtains soft
    const n = 48, m = 64; curtain ??= document.createElement("canvas"); if (curtain.width !== n) { curtain.width = n; curtain.height = m; }
    const c = curtain.getContext("2d"); if (!c) return;
    c.globalCompositeOperation = "source-over"; c.clearRect(0, 0, n, m); c.globalCompositeOperation = "lighter";
    [e.color, "#5b6cff", "#b04dff"].forEach((col, k) => {
      for (let i = 0; i < n; i++) {
        const u = i / n, top = m * (0.18 + k * 0.12 + 0.12 * Math.sin(u * 5 + t * 0.35 + k * 2) + 0.05 * Math.sin(u * 13 - t * 0.5)), len = m * (0.4 + 0.18 * Math.sin(u * 8 + t * 0.6 + k));
        const g = c.createLinearGradient(0, top, 0, top + len), a = 0.5 + 0.3 * Math.sin(u * 21 + t * 1.1 + k * 3);
        g.addColorStop(0, tint(col, 0)); g.addColorStop(0.25, tint(col, a)); g.addColorStop(1, tint(col, 0));
        c.fillStyle = g; c.fillRect(i, top, 1, len);
      }
    });
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; ctx.drawImage(curtain, b.x - b.w * 0.02, b.y, b.w * 1.04, b.h);
  },
  disco: ({ ctx, b, e, t }) => {
    // spots thrown by a mirror ball, sliding round the room
    ctx.globalCompositeOperation = "lighter";
    const cols = ["#ffffff", e.color, "#ff4dd2", "#4de1ff"], r = Math.min(b.w, b.h) * 0.035;
    for (let row = 0; row < 9; row++) for (let i = 0; i < 9; i++) {
      const lat = (row + 0.5) / 9, u = fr(i / 9 + row * 0.37 + t * 0.03) * 2 - 1, bow = Math.cos(u * 1.3);
      const x = b.x + b.w / 2 + Math.sin(u * 1.57) * b.w * 0.56, y = b.y + b.h / 2 + (lat - 0.5) * b.h * (1.15 - 0.25 * bow);
      ctx.fillStyle = tint(cols[(row * 5 + i * 3) % 4], 0.35 + 0.6 * rnd(row * 9 + i + Math.floor(t) * 0.01));
      ctx.beginPath(); ctx.ellipse(x, y, r * (0.5 + 0.9 * bow), r * 0.8, u * 0.5, 0, TAU); ctx.fill();
    }
  },
  kaleido: ({ ctx, b, e, t }) => {
    const R = Math.hypot(b.w, b.h) / 2, seg = 12;
    ctx.globalCompositeOperation = "lighter"; ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.rotate(t * 0.08);
    const cols = [e.color, "#ff2bd6", "#00e5ff", "#ffe629", "#7a5cff"];
    for (let s = 0; s < seg; s++) {
      ctx.save(); ctx.rotate((s / seg) * TAU); if (s % 2) ctx.scale(1, -1);
      for (let i = 0; i < 7; i++) {
        const r = R * (0.12 + 0.13 * i + 0.06 * Math.sin(t * 0.5 + i * 1.7)), a = 0.26 * (0.5 + 0.5 * Math.sin(t * 0.37 + i * 2.1)), z = R * (0.05 + 0.04 * Math.sin(t * 0.6 + i));
        ctx.fillStyle = tint(cols[i % 5], 0.6); ctx.save(); ctx.translate(Math.cos(a) * r, Math.sin(a) * r); ctx.rotate(t * 0.4 + i);
        ctx.beginPath(); if (i % 2) ctx.rect(-z, -z, z * 2, z * 2); else { ctx.moveTo(z * 1.6, 0); ctx.lineTo(-z, z); ctx.lineTo(-z, -z); } ctx.fill(); ctx.restore();
      }
      ctx.restore();
    }
  },
  vortex: ({ ctx, b, e, t }) => {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, kx = b.w / 2, ky = b.h / 2;
    for (let i = 0; i < 260; i++) {
      const life = fr(rnd(i) + t * 0.06), r = (1 - life) ** 1.4 * 1.25, a = rnd(i + 0.3) * TAU + life * 9 + t * 0.15;
      ctx.fillStyle = tint(i % 5 ? e.color : "#ffffff", Math.min(1, life * 4) * 0.9);
      dot(ctx, cx + Math.cos(a) * r * kx, cy + Math.sin(a) * r * ky, 0.8 + (1 - life) * 2.2);
    }
    glow(ctx, cx, cy, Math.min(kx, ky) * 0.35, e.color, 0.6);
  },
  hex: ({ ctx, b, e, t }) => {
    const s = Math.max(9, Math.min(b.w, b.h) / 11), dx = s * Math.sqrt(3), cx = b.x + b.w / 2, cy = b.y + b.h / 2, R = Math.hypot(b.w, b.h) / 2;
    ctx.lineWidth = Math.max(1, s * 0.07);
    for (let j = 0, y = b.y; y < b.y + b.h + s * 2; j++, y += s * 1.5) for (let x = b.x + (j % 2 ? dx / 2 : 0); x < b.x + b.w + dx; x += dx) {
      const d = Math.hypot(x - cx, y - cy) / R, v = Math.max(0, Math.sin((d * 2.2 - t * 0.5) * TAU)) ** 3;
      ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + Math.PI / 6; ctx.lineTo(x + Math.cos(a) * s * 0.9, y + Math.sin(a) * s * 0.9); } ctx.closePath();
      ctx.fillStyle = tint(e.color, v * 0.75); ctx.fill(); ctx.strokeStyle = tint(e.color, 0.25 + v * 0.75); ctx.stroke();
    }
  },
  matrix: ({ ctx, b, e, t }) => {
    const s = Math.max(9, Math.min(b.w, b.h) / 16), cols = Math.ceil(b.w / s), rows = Math.ceil(b.h / s);
    ctx.font = `700 ${s}px ui-monospace, Menlo, monospace`; ctx.textAlign = "center"; ctx.textBaseline = "top";
    for (let c = 0; c < cols; c++) {
      const len = 7 + Math.floor(rnd(c) * 9), head = Math.floor(fr(rnd(c * 3.3) + t * 0.07 * (0.6 + rnd(c * 1.9))) * (rows + len));
      for (let k = 0; k < len; k++) {
        const r = head - k; if (r < 0 || r >= rows) continue;
        ctx.fillStyle = k ? tint(e.color, 1 - k / len) : "#ffffff";
        ctx.fillText(String.fromCharCode(0x30a1 + Math.floor(rnd(c * 31 + r * 7 + Math.floor(t * 0.5 + rnd(r + c))) * 84)), b.x + (c + 0.5) * s, b.y + r * s);
      }
    }
  },
  water: ({ ctx, b, e, t }) => {
    // light playing on the bottom of a pool
    const s = Math.max(24, Math.min(b.w, b.h) / 4.5), nx = Math.ceil(b.w / s) + 2, ny = Math.ceil(b.h / s) + 2;
    const P = (i: number, j: number): [number, number] => [b.x + (i - 0.5 + 0.42 * Math.sin(t * 0.45 + i * 2.1 + j * 3.7)) * s, b.y + (j - 0.5 + 0.42 * Math.cos(t * 0.38 + i * 4.3 + j * 1.3)) * s];
    const bg = ctx.createLinearGradient(0, b.y, 0, b.y + b.h); bg.addColorStop(0, tint(e.color, 0.35)); bg.addColorStop(1, tint(e.color, 0.12)); ctx.fillStyle = bg; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    for (const [w, c] of [[s * 0.16, tint(e.color, 0.3)], [s * 0.05, "rgba(255,255,255,0.6)"]] as const) {
      ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath();
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const p = P(i, j);
        for (const q of [P(i + 1, j), P(i, j + 1)]) { const mx = (p[0] + q[0]) / 2 + s * 0.22 * Math.sin(t * 0.7 + i * 5 + j), my = (p[1] + q[1]) / 2 + s * 0.22 * Math.cos(t * 0.6 + j * 5 + i); ctx.moveTo(...p); ctx.quadraticCurveTo(mx, my, ...q); }
      }
      ctx.stroke();
    }
  },
  fireflies: ({ ctx, b, e, t }) => {
    for (let i = 0; i < 34; i++) {
      const x = b.x + b.w * (0.5 + 0.5 * Math.sin(t * 0.11 * (0.5 + rnd(i)) + i * 2.4) * Math.cos(t * 0.05 + i)), y = b.y + b.h * (0.5 + 0.5 * Math.sin(t * 0.09 * (0.5 + rnd(i + 9)) + i * 4.1));
      const on = Math.max(0, Math.sin(t * 0.5 * (0.6 + rnd(i * 3)) + i * 1.7)) ** 2, r = Math.min(b.w, b.h) * 0.06;
      glow(ctx, x, y, r, e.color, on); ctx.fillStyle = `rgba(255,255,255,${on})`; dot(ctx, x, y, r * 0.09);
    }
  },
  embers: ({ ctx, b, e, t }) => {
    const g = ctx.createLinearGradient(0, b.y + b.h, 0, b.y + b.h * 0.6); g.addColorStop(0, tint(e.color, 0.5)); g.addColorStop(1, tint(e.color, 0)); ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.w, b.h);
    const n = Math.min(160, Math.max(50, Math.round((b.w * b.h) / 1200)));
    for (let i = 0; i < n; i++) {
      const life = fr(rnd(i * 1.7) + t * 0.07 * (0.5 + rnd(i))), x = b.x + b.w * (rnd(i * 2.9) + 0.07 * Math.sin(life * 9 + i)), y = b.y + b.h * (1.02 - life * 1.1), r = (1 - life) * (1 + rnd(i * 5) * 2.4);
      ctx.fillStyle = tint(life < 0.25 ? "#fff0b8" : e.color, (1 - life) * (0.6 + 0.4 * Math.sin(t * 6 + i))); dot(ctx, x, y, r);
    }
  },
  lava: ({ ctx, b, e, t }) => {
    const m = Math.min(b.w, b.h);
    const g = ctx.createLinearGradient(0, b.y + b.h, 0, b.y); g.addColorStop(0, tint(e.color, 0.45)); g.addColorStop(1, tint(e.color, 0.08)); ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.w, b.h);
    for (let i = 0; i < 8; i++) {
      const r = m * (0.1 + 0.11 * rnd(i * 3.7)), v = Math.sin(t * 0.12 * (0.6 + rnd(i)) + i * 1.9), x = b.x + b.w * (0.5 + 0.32 * Math.sin(i * 2.4 + t * 0.05)), y = b.y + b.h / 2 - v * (b.h / 2 - r * 0.4), sq = 1 + 0.25 * Math.cos(t * 0.24 + i);
      const q = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 0, x, y, r * 1.35); q.addColorStop(0, "#fff3c4"); q.addColorStop(0.35, tint(e.color, 1)); q.addColorStop(0.75, tint(e.color, 0.85)); q.addColorStop(1, tint(e.color, 0));
      ctx.fillStyle = q; ctx.beginPath(); ctx.ellipse(x, y, r * 1.2 / sq, r * 1.2 * sq, 0, 0, TAU); ctx.fill();
    }
  },
  petals: ({ ctx, b, e, t }) => {
    const m = Math.min(b.w, b.h), base = ctx.globalAlpha;
    for (let i = 0; i < 64; i++) {
      // far ones are small, dim and slow; a few drift close to the lens, big and soft
      const near = i / 64, close = i > 58, s = m * (close ? 0.1 : 0.014 + 0.034 * near), y = b.y + fr(rnd(i * 6.1) + t * (0.022 + 0.045 * near)) * (b.h + 4 * s) - 2 * s, x = b.x + rnd(i * 2.2) * b.w + (Math.sin(t * 0.42 + i) + 0.5 * Math.sin(t * 0.9 + i * 2.3)) * m * 0.06;
      const turn = Math.sin(t * 0.6 + i * 2), white = i % 3 === 0;
      ctx.save(); ctx.globalAlpha = base * (close ? 0.22 : 0.4 + 0.6 * near); ctx.translate(x, y); ctx.rotate(t * 0.35 * (rnd(i) - 0.5) * 2 + i); ctx.scale(1, 0.25 + 0.75 * Math.abs(turn));
      const g = ctx.createRadialGradient(0, s, 0, 0, 0, s * 1.7), lit = 0.55 + 0.45 * Math.abs(turn);
      g.addColorStop(0, tint(e.color, 0.95)); g.addColorStop(0.55, tint(white ? "#fff4f2" : e.color, lit)); g.addColorStop(1, tint("#ffffff", close ? 0 : lit * 0.9)); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, s); ctx.bezierCurveTo(-s * 1.35, s * 0.25, -s * 0.95, -s * 1.15, -s * 0.12, -s * 0.95); ctx.lineTo(0, -s * 0.78); ctx.lineTo(s * 0.12, -s * 0.95); ctx.bezierCurveTo(s * 0.95, -s * 1.15, s * 1.35, s * 0.25, 0, s); ctx.fill();
      if (!close && near > 0.35) { ctx.strokeStyle = tint("#ffffff", 0.25); ctx.lineWidth = s * 0.05; ctx.beginPath(); ctx.moveTo(0, s * 0.8); ctx.quadraticCurveTo(s * 0.1, 0, 0, -s * 0.6); ctx.stroke(); }
      ctx.restore();
    }
  },
  meteors: ({ ctx, b, e, t }) => {
    for (let i = 0; i < 60; i++) { ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.5 * rnd(i + Math.floor(t * 0.5 + rnd(i)) * 0.1)})`; dot(ctx, b.x + rnd(i * 3.3) * b.w, b.y + rnd(i * 5.9) * b.h, 0.5 + rnd(i) * 0.9); }
    const L = Math.hypot(b.w, b.h); ctx.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      const c = t * 0.16 + i * 0.37, n = Math.floor(c), p = fr(c) * 2.2; if (p > 1.3) continue;
      const x = b.x + (rnd(n * 7 + i) * 1.3) * b.w - p * L * 0.55, y = b.y - b.h * 0.1 + rnd(n * 3 + i * 5) * b.h * 0.4 + p * L * 0.4, tx = x + L * 0.17, ty = y - L * 0.124;
      const g = ctx.createLinearGradient(x, y, tx, ty); g.addColorStop(0, "#ffffff"); g.addColorStop(0.15, tint(e.color, 0.9)); g.addColorStop(1, tint(e.color, 0));
      ctx.strokeStyle = g; ctx.lineWidth = Math.max(1.5, L * 0.006); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke(); glow(ctx, x, y, L * 0.03, e.color, 0.9);
    }
  },
  fireworks: ({ ctx, b, e, t }) => {
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    const cols = [e.color, "#ff4d7d", "#4de1ff", "#ffcf4a", "#b04dff", "#ffe9c4"], m = Math.min(b.w, b.h);
    for (let i = 0; i < 5; i++) {
      const c = t * 0.19 + i * 0.213, n = Math.floor(c) * 11 + i, p = fr(c), x = b.x + b.w * (0.14 + 0.72 * rnd(n)), y = b.y + b.h * (0.16 + 0.36 * rnd(n + 0.5)), col = cols[Math.floor(rnd(n + 0.7) * 6)], two = cols[Math.floor(rnd(n + 0.2) * 6)], kind = Math.floor(rnd(n + 0.9) * 3);
      if (p < 0.2) { // the rocket, shedding sparks
        const u = p / 0.2, at = (v: number) => b.y + b.h + (y - b.y - b.h) * (1 - (1 - v) ** 2);
        for (let k = 0; k < 16; k++) { const v = Math.max(0, u - k * 0.018); ctx.fillStyle = tint("#ffdca0", (1 - k / 16) * 0.8); dot(ctx, x + (rnd(n + k) - 0.5) * m * 0.012 * k * 0.3, at(v), m * 0.005 * (1 - k / 22)); }
        glow(ctx, x, at(u), m * 0.04, "#ffdca0", 1); continue;
      }
      const u = (p - 0.2) / 0.8, big = m * (0.3 + 0.16 * rnd(n + 3)), fade = (1 - u) ** 1.5, place = (a: number, r: number, v: number): [number, number] => { const out = 1 - Math.exp(-4.2 * v); return [x + Math.cos(a) * r * out, y + Math.sin(a) * r * out + v * v * m * (kind === 2 ? 0.34 : 0.17)]; };
      if (u < 0.12) { glow(ctx, x, y, big * 1.5, col, (1 - u / 0.12) * 0.8); glow(ctx, x, y, big * 0.5, "#ffffff", 1 - u / 0.12); }
      const N = kind === 1 ? 120 : 96;
      for (let k = 0; k < N; k++) {
        // a ball seen from the front: sparks at every depth, so the middle fills in
        const a = (k * 2.39996 + n) % TAU, r = kind === 1 && k % 3 === 0 ? big * 0.45 : big * Math.sqrt(1 - (1 - (2 * (k + 0.5)) / N) ** 2) * (0.92 + 0.16 * rnd(n + k));
        const tail = kind === 2 ? 0.16 : 0.055, [x1, y1] = place(a, r, u), [x0, y0] = place(a, r, Math.max(0, u - tail)), tw = u > 0.5 ? 0.35 + 0.65 * rnd(k + Math.floor(t * 14)) : 1, c1 = kind === 2 ? "#ffc766" : k % 3 === 0 ? two : col;
        ctx.strokeStyle = tint(c1, fade * 0.5 * tw); ctx.lineWidth = Math.max(1, m * 0.005); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.fillStyle = tint("#ffffff", fade * tw); dot(ctx, x1, y1, Math.max(0.7, m * 0.0034));
      }
    }
  },
  hearts: ({ ctx, b, e, t }) => {
    const m = Math.min(b.w, b.h), beat = 1 + 0.16 * Math.exp(-4 * fr(t)), base = ctx.globalAlpha;
    for (let i = 0; i < 30; i++) {
      const near = i / 30, life = fr(rnd(i * 5.3) + t * (0.025 + 0.035 * near)), s = m * (0.016 + 0.06 * near * near + 0.012 * rnd(i * 2.7)) * beat, x = b.x + b.w * (0.05 + 0.9 * rnd(i * 3.9)) + Math.sin(t * 0.5 + i) * m * 0.04, y = b.y + b.h + s * 2 - life * (b.h + s * 4), a = Math.min(1, life * 6, (1 - life) * 3) * (0.35 + 0.65 * near), col = i % 5 ? e.color : "#ffe3ea";
      ctx.globalAlpha = base; glow(ctx, x, y, s * 2.6, col, a * 0.4);
      ctx.save(); ctx.globalAlpha = base * a; ctx.translate(x, y); ctx.rotate(Math.sin(t * 0.4 + i) * 0.25); ctx.scale(0.82 + 0.18 * Math.cos(t * 0.5 + i * 2), 1);
      const g = ctx.createRadialGradient(-s * 0.45, -s * 0.6, 0, 0, -s * 0.1, s * 1.6); g.addColorStop(0, "#ffffff"); g.addColorStop(0.22, tint(col, 1)); g.addColorStop(1, tint(col, 0.55)); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, s); ctx.bezierCurveTo(-s * 1.9, -s * 0.2, -s * 0.95, -s * 1.45, 0, -s * 0.55); ctx.bezierCurveTo(s * 0.95, -s * 1.45, s * 1.9, -s * 0.2, 0, s); ctx.fill(); ctx.restore();
    }
  },
  wisps: ({ ctx, b, e, t }) => {
    // little sheet ghosts drifting up and through
    const m = Math.min(b.w, b.h), base = ctx.globalAlpha, mix = ctx.globalCompositeOperation;
    for (let i = 0; i < 6; i++) {
      const c = rnd(i * 4.1) + t * 0.035 * (0.7 + rnd(i) * 0.6), life = fr(c), n = Math.floor(c), s = m * (0.11 + 0.07 * rnd(i * 2.3)), x = b.x + b.w * (0.14 + 0.72 * rnd(i * 7.3 + n)) + Math.sin(t * 0.3 + i * 2) * m * 0.09, y = b.y + b.h * (1.15 - life * 1.3);
      ctx.globalAlpha = base * Math.sin(life * Math.PI); glow(ctx, x, y, s * 2.1, e.color, 0.35);
      const g = ctx.createLinearGradient(0, y - s, 0, y + s * 1.5); g.addColorStop(0, tint(e.color, 0.95)); g.addColorStop(1, tint(e.color, 0.05)); ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, s * 0.72, Math.PI, 0);
      for (let k = 0; k <= 12; k++) ctx.lineTo(x + s * 0.72 * (1 - k / 6) + Math.sin(t * 0.8 + i) * s * 0.12, y + s * (1.3 + 0.16 * Math.sin(k * 1.9 + t * 1.3)));
      ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = "source-over"; // black features must cover, not add
      ctx.fillStyle = "#000"; for (const d of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + d * s * 0.25, y - s * 0.1, s * 0.1, s * 0.16, 0, 0, TAU); ctx.fill(); }
      ctx.beginPath(); ctx.ellipse(x, y + s * 0.28, s * 0.1, s * 0.15, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = mix;
    }
  },
  eyes: ({ ctx, b, e, t }) => {
    const m = Math.min(b.w, b.h), mix = ctx.globalCompositeOperation;
    for (let i = 0; i < 9; i++) {
      const c = t * 0.07 + rnd(i * 3.1), n = Math.floor(c), p = fr(c), x = b.x + b.w * (0.12 + 0.76 * rnd(i * 5.7 + n * 1.3)), y = b.y + b.h * (((i + 0.5) / 9) * 0.86 + 0.07), s = m * (0.03 + 0.03 * rnd(i + n));
      const blink = Math.min(1, Math.abs(fr(t * 0.13 + rnd(i)) - 0.5) * 30), open = Math.min(1, p * 7, (1 - p) * 7) * blink, look = Math.sin(t * 0.25 + i) * s * 0.3;
      if (open <= 0.02) continue;
      for (const d of [-1, 1]) { glow(ctx, x + d * s * 1.5, y, s * 2, e.color, 0.35 * open); ctx.fillStyle = e.color; ctx.beginPath(); ctx.ellipse(x + d * s * 1.5, y, s, s * 0.72 * open, d * 0.3, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x + d * s * 1.5 + look, y, s * 0.2, s * 0.62 * open, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = mix; }
    }
  },
  bats: ({ ctx, b, e, t }) => {
    const m = Math.min(b.w, b.h); ctx.fillStyle = e.color;
    for (let i = 0; i < 13; i++) {
      const dir = i % 2 ? 1 : -1, u = fr(rnd(i * 3.7) + t * 0.05 * (0.7 + rnd(i))), s = m * (0.04 + 0.05 * rnd(i * 2.1)), x = b.x - 2 * s + (dir > 0 ? u : 1 - u) * (b.w + 4 * s), y = b.y + b.h * (0.1 + 0.75 * rnd(i * 6.3)) + Math.sin(t * 0.7 + i) * m * 0.07, f = Math.sin(t * 4 + i * 2) * s * 0.6;
      ctx.beginPath(); ctx.moveTo(x, y - s * 0.3); ctx.lineTo(x + s * 0.16, y - s * 0.52); ctx.lineTo(x + s * 0.24, y - s * 0.14);
      ctx.quadraticCurveTo(x + s, y - s * 0.55 - f, x + s * 1.75, y - f); ctx.quadraticCurveTo(x + s * 1.25, y + s * 0.02 - f * 0.5, x + s * 0.95, y + s * 0.34 - f * 0.4); ctx.quadraticCurveTo(x + s * 0.5, y + s * 0.1, x, y + s * 0.55);
      ctx.quadraticCurveTo(x - s * 0.5, y + s * 0.1, x - s * 0.95, y + s * 0.34 - f * 0.4); ctx.quadraticCurveTo(x - s * 1.25, y + s * 0.02 - f * 0.5, x - s * 1.75, y - f); ctx.quadraticCurveTo(x - s, y - s * 0.55 - f, x - s * 0.24, y - s * 0.14); ctx.lineTo(x - s * 0.16, y - s * 0.52); ctx.closePath(); ctx.fill();
    }
  },
  candle: ({ ctx, b, e, t }) => {
    const h = b.h * 0.5, sway = (Math.sin(t * 1.3) * 0.5 + Math.sin(t * 3.1) * 0.3) * h * 0.06, fl = 0.9 + 0.07 * Math.sin(t * 5.3) + 0.05 * Math.sin(t * 8.1), cx = b.x + b.w / 2, y0 = b.y + b.h * 0.78, w = Math.min(b.w * 0.16, h * 0.2);
    glow(ctx, cx, y0 - h * 0.4, Math.max(b.w, b.h) * 0.62 * fl, e.color, 0.55);
    for (const [k, c, a] of [[1, e.color, 0.9], [0.72, "#ffd27a", 0.95], [0.42, "#fffbe6", 1]] as const) {
      const H = h * k * fl, W = w * k, x = cx + sway * k; ctx.fillStyle = tint(c, a);
      ctx.beginPath(); ctx.moveTo(cx, y0); ctx.bezierCurveTo(cx - W * 1.5, y0 - H * 0.12, cx - W * 0.8, y0 - H * 0.55, x, y0 - H); ctx.bezierCurveTo(cx + W * 0.8, y0 - H * 0.55, cx + W * 1.5, y0 - H * 0.12, cx, y0); ctx.fill();
    }
    glow(ctx, cx, y0, w * 0.9, "#3e63dd", 0.7);
  },
  static: ({ ctx, b, e, t }) => {
    // an old television between stations
    const n = 96, m = Math.max(16, Math.min(192, Math.round((n * b.h) / Math.max(1, b.w)))), f = Math.floor(t * 6);
    noise ??= document.createElement("canvas"); if (noise.width !== n || noise.height !== m) { noise.width = n; noise.height = m; }
    const nc = noise.getContext("2d"); if (!nc) return;
    const im = nc.createImageData(n, m), roll = fr(t * 0.09) * 1.3 - 0.15; let s = (f * 7919 + 1) >>> 0;
    const c = parseInt(e.color.slice(1), 16) || 0xffffff, rgb = [c >> 16, (c >> 8) & 255, c & 255];
    for (let i = 0; i < n * m; i++) { s = (s * 1664525 + 1013904223) >>> 0; const y = Math.floor(i / n) / m, v = ((s >>> 24) / 255) * (Math.abs(y - roll) < 0.08 ? 1 : 0.55); for (let k = 0; k < 3; k++) im.data[i * 4 + k] = rgb[k] * v; im.data[i * 4 + 3] = 255; }
    nc.putImageData(im, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(noise, b.x, b.y, b.w, b.h); ctx.imageSmoothingEnabled = true;
  },
  scope: ({ ctx, b, e, t, level }) => {
    ctx.globalCompositeOperation = "lighter"; ctx.lineJoin = "round";
    const amp = b.h * 0.42 * (e.react ? 0.06 + Math.min(1, level) * 0.94 : 0.75);
    for (let k = 0; k < 3; k++) for (const [w, a] of [[7, 0.18], [2, 0.95]]) {
      ctx.strokeStyle = tint(["#ffffff", e.color, e.color][k], a * (1 - k * 0.25)); ctx.lineWidth = w; ctx.beginPath();
      for (let i = 0; i <= 80; i++) { const u = i / 80; ctx.lineTo(b.x + u * b.w, b.y + b.h / 2 + Math.sin(u * Math.PI) * amp * (0.6 * Math.sin(u * (9 + k * 3) + t * 2.2 + k) + 0.4 * Math.sin(u * (23 - k * 4) - t * 3.1))); }
      ctx.stroke();
    }
  },
} satisfies Record<string, (d: Draw) => void>;
export type MoreId = keyof typeof MORE;
