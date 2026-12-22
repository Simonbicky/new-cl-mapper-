// Finds a picture frame's four corners in a photo, on the device: edges → straight lines (Hough) →
// the four lines whose sides have the most edge under them → a fine fit at higher resolution.
import type { Pt, Quad } from "../../store/session";
import { homography } from "./homography";
import { UNIT } from "./warp";

export type Gray = { d: Float32Array; w: number; h: number };
type Grad = { gx: Float32Array; gy: Float32Array; m: Float32Array; w: number; h: number };
type Line = { t: number; r: number; c: number; s: number; votes: number }; // x·cos t + y·sin t = r

export function grayFrom(rgba: Uint8ClampedArray, w: number, h: number): Gray {
  const d = new Float32Array(w * h);
  // square root lifts the shadows, so dark frames in a dark room still have edges
  for (let i = 0; i < d.length; i++) d[i] = 16 * Math.sqrt(0.3 * rgba[i * 4] + 0.59 * rgba[i * 4 + 1] + 0.11 * rgba[i * 4 + 2]);
  return { d, w, h };
}

function shrink(g: Gray, max: number): Gray {
  const k = Math.min(1, max / Math.max(g.w, g.h)); if (k === 1) return g;
  const w = Math.max(8, Math.round(g.w * k)), h = Math.max(8, Math.round(g.h * k)), d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.floor((x * g.w) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * g.w) / w)), y0 = Math.floor((y * g.h) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * g.h) / h));
    let a = 0; for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) a += g.d[j * g.w + i];
    d[y * w + x] = a / ((x1 - x0) * (y1 - y0));
  }
  return { d, w, h };
}

function blur({ d, w, h }: Gray): Gray {
  const t = new Float32Array(d.length), o = new Float32Array(d.length), c = (v: number, n: number) => (v < 0 ? 0 : v >= n ? n - 1 : v);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) t[y * w + x] = (d[y * w + c(x - 1, w)] + 2 * d[y * w + x] + d[y * w + c(x + 1, w)]) / 4;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = (t[c(y - 1, h) * w + x] + 2 * t[y * w + x] + t[c(y + 1, h) * w + x]) / 4;
  return { d: o, w, h };
}

function gradient({ d, w, h }: Gray): Grad {
  const gx = new Float32Array(w * h), gy = new Float32Array(w * h), m = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    gx[i] = d[i + 1 - w] + 2 * d[i + 1] + d[i + 1 + w] - d[i - 1 - w] - 2 * d[i - 1] - d[i - 1 + w];
    gy[i] = d[i + w - 1] + 2 * d[i + w] + d[i + w + 1] - d[i - w - 1] - 2 * d[i - w] - d[i - w + 1];
    m[i] = Math.hypot(gx[i], gy[i]);
  }
  return { gx, gy, m, w, h };
}

/** Thin edges, comparing each spot with its own neighbourhood so faint frames aren't drowned by bright ones. */
function edges(g: Grad): Uint8Array {
  const { m, gx, gy, w, h } = g, on = new Uint8Array(w * h), B = 32;
  const sorted = Float32Array.from(m).sort(), floor = Math.max(6, sorted[Math.floor(sorted.length * 0.6)]);
  const bw = Math.ceil(w / B), bh = Math.ceil(h / B), mean = new Float32Array(bw * bh), cnt = new Float32Array(bw * bh);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const b = ((y / B) | 0) * bw + ((x / B) | 0); mean[b] += m[y * w + x]; cnt[b]++; }
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, b = ((y / B) | 0) * bw + ((x / B) | 0);
    if (m[i] < floor || m[i] < (0.9 * mean[b]) / cnt[b]) continue;
    const ux = Math.round(gx[i] / m[i]), uy = Math.round(gy[i] / m[i]);
    if (m[i] >= m[i + uy * w + ux] && m[i] >= m[i - uy * w - ux]) on[i] = 1;
  }
  return on;
}

function lines(g: Grad, on: Uint8Array, near?: Pt): Line[] {
  const { w, h, gx, gy } = g, T = 180, R = Math.ceil(Math.hypot(w, h)), acc = new Float32Array(T * (2 * R + 1));
  const cos = Array.from({ length: T }, (_, t) => Math.cos((t * Math.PI) / T)), sin = Array.from({ length: T }, (_, t) => Math.sin((t * Math.PI) / T));
  const reach = 0.3 * Math.max(w, h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (!on[i]) continue;
    const a = Math.round((Math.atan2(gy[i], gx[i]) * T) / Math.PI), k = near ? Math.exp(-(((x - near.x) ** 2 + (y - near.y) ** 2) / (2 * reach * reach))) : 1;
    for (let q = a - 6; q <= a + 6; q++) { const t = ((q % T) + T) % T; acc[t * (2 * R + 1) + Math.round(x * cos[t] + y * sin[t]) + R] += k; }
  }
  const pick = (vertical: boolean) => {
    const out: Line[] = [], a = Float32Array.from(acc);
    for (let n = 0; n < 20; n++) {
      let best = 0, bt = 0, br = 0;
      for (let t = 0; t < T; t++) {
        const nearX = t < 40 || t > 140; if (vertical ? !nearX : t < 50 || t > 130) continue;
        for (let r = 0; r <= 2 * R; r++) if (a[t * (2 * R + 1) + r] > best) { best = a[t * (2 * R + 1) + r]; bt = t; br = r; }
      }
      if (best < 6) break;
      out.push({ t: bt, r: br - R, c: cos[bt], s: sin[bt], votes: best });
      for (let d = -3; d <= 3; d++) { // clear the neighbourhood (an angle past 180° is the same line with r negated)
        const flip = bt + d < 0 || bt + d >= T, t = (bt + d + T) % T, r0 = flip ? 2 * R - br : br;
        for (let r = Math.max(0, r0 - 3); r <= Math.min(2 * R, r0 + 3); r++) a[t * (2 * R + 1) + r] = 0;
      }
    }
    return out;
  };
  return [...pick(true), ...pick(false)];
}

type L = { c: number; s: number; r: number };
const meet = (a: L, b: L): Pt | null => { const d = a.c * b.s - a.s * b.c; return Math.abs(d) < 0.2 ? null : { x: (a.r * b.s - b.r * a.s) / d, y: (a.c * b.r - b.c * a.r) / d }; };
const inside = (q: Quad, p: Pt) => q.every((a, i) => { const b = q[(i + 1) % 4]; return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= 0; });
const areaOf = (q: Quad) => Math.abs(q.reduce((a, p, i) => { const n = q[(i + 1) % 4]; return a + p.x * n.y - n.x * p.y; }, 0)) / 2;

/** How well an edge runs along a side: how much of it is covered (0–1), how strong it is and which way it goes, and
 * how far it carries on past the corners. A frame's edge stops at its corners; a shelf or curtain line keeps going. */
type Side = { cover: number; signed: number; over: number };
function support(g: Grad, on: Uint8Array, a: Pt, b: Pt): Side {
  const len = Math.hypot(b.x - a.x, b.y - a.y), nx = (b.y - a.y) / len, ny = -(b.x - a.x) / len;
  const run = (f0: number, f1: number) => {
    const n = Math.max(5, Math.round(((f1 - f0) * len) / 2)); let hit = 0, sum = 0, seen = 0;
    for (let k = 0; k < n; k++) {
      const f = f0 + ((k + 0.5) / n) * (f1 - f0), x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
      let any = false;
      for (const o of [0, 1, -1]) {
        const X = Math.round(x + nx * o), Y = Math.round(y + ny * o); if (X < 1 || Y < 1 || X >= g.w - 1 || Y >= g.h - 1) continue;
        any = true;
        const i = Y * g.w + X, v = g.gx[i] * nx + g.gy[i] * ny; if (on[i] && Math.abs(v) > 0.85 * g.m[i]) { hit++; sum += v; break; }
      }
      if (any) seen++;
    }
    return { cover: seen ? hit / n : 0, signed: sum / n };
  };
  const ext = Math.max(0.12, 8 / len), m = run(0.02, 0.98);
  return { ...m, over: (run(-ext, -0.03).cover + run(1.03, 1 + ext).cover) / 2 };
}

/** Slide each side onto the strongest edge beside it, then recut the corners. */
function refine(g: Grad, q: Quad, reach: number): Quad {
  const ls = q.map((a, i): L => {
    const b = q[(i + 1) % 4], len = Math.hypot(b.x - a.x, b.y - a.y), nx = (b.y - a.y) / len, ny = -(b.x - a.x) / len, pts: [number, number][] = [];
    for (let k = 0; k < 40; k++) {
      const f = 0.06 + (0.88 * k) / 39, x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
      let best = 0, bo = 0;
      for (let o = -reach; o <= reach; o++) {
        const X = Math.round(x + nx * o), Y = Math.round(y + ny * o); if (X < 1 || Y < 1 || X >= g.w - 1 || Y >= g.h - 1) continue;
        const j = Y * g.w + X, v = Math.abs(g.gx[j] * nx + g.gy[j] * ny) * (1 - (0.5 * Math.abs(o)) / reach); if (v > best) { best = v; bo = o; }
      }
      if (best) pts.push([f * len, bo]);
    }
    // offset = m·along + c, fitted twice, dropping stray points the second time
    let m = 0, c = 0, use = pts;
    for (let pass = 0; pass < 2 && use.length > 5; pass++) {
      if (pass) { use = pts.filter(([t, o]) => Math.abs(o - m * t - c) < Math.max(1.5, reach / 3)); if (use.length < 6) break; }
      const n = use.length, st = use.reduce((s, p) => s + p[0], 0), so = use.reduce((s, p) => s + p[1], 0), stt = use.reduce((s, p) => s + p[0] * p[0], 0), sto = use.reduce((s, p) => s + p[0] * p[1], 0);
      m = (n * sto - st * so) / (n * stt - st * st || 1); c = (so - m * st) / n;
    }
    const A = { x: a.x + nx * c, y: a.y + ny * c }, B = { x: b.x + nx * (m * len + c), y: b.y + ny * (m * len + c) }, l = Math.hypot(B.x - A.x, B.y - A.y), cx = (B.y - A.y) / l, sy = -(B.x - A.x) / l;
    return { c: cx, s: sy, r: A.x * cx + A.y * sy };
  });
  const out = [0, 1, 2, 3].map((i) => meet(ls[(i + 3) % 4], ls[i]));
  return out.every((p, i) => p && Math.hypot(p.x - q[i].x, p.y - q[i].y) < reach * 3) && homography(UNIT, out as Quad) ? (out as Quad) : q;
}

/** Best guesses for a frame's corners (TL, TR, BR, BL, 0–1 of the photo), best first. `tap` picks the frame under a finger. */
export function detectFrames(photo: Gray, tap?: Pt, max = 5): Quad[] {
  const small = shrink(photo, 320), g = gradient(blur(small)), on = edges(g), { w, h } = g;
  const near = tap && { x: tap.x * w, y: tap.y * h }, ls = lines(g, on, near), seen = new Map<string, Side>();
  const typical = Float32Array.from(g.m).sort()[Math.floor(g.m.length / 2)]; // how busy the photo is: a real edge stands well clear of it
  const V = ls.filter((l) => l.t < 45 || l.t > 135), H = ls.filter((l) => l.t >= 45 && l.t <= 135), all: { q: Quad; score: number }[] = [];
  const pairs = (a: Line[]) => a.flatMap((p, i) => a.slice(i + 1).map((r) => [p, r] as const));
  for (const [v1, v2] of pairs(V)) for (const [h1, h2] of pairs(H)) {
    const p = [meet(v1, h1), meet(v2, h1), meet(v2, h2), meet(v1, h2)]; if (p.some((x) => !x)) continue;
    let q = p as Quad;
    if (q[0].x + q[3].x > q[1].x + q[2].x) q = [q[1], q[0], q[3], q[2]];
    if (q[0].y + q[1].y > q[2].y + q[3].y) q = [q[3], q[2], q[1], q[0]];
    if (q.some((c) => c.x < 0 || c.y < 0 || c.x > w || c.y > h)) continue;
    const a = areaOf(q) / (w * h); if (a < 0.012 || a > 0.94 || !homography(UNIT, q)) continue;
    if (near && !inside(q, near)) continue;
    const sides = q.map((c, i) => {
      const n = q[(i + 1) % 4], key = `${Math.round(c.x)},${Math.round(c.y)},${Math.round(n.x)},${Math.round(n.y)}`;
      if (!seen.has(key)) seen.set(key, Math.hypot(c.x - n.x, c.y - n.y) < 12 ? { cover: 0, signed: 0, over: 1 } : support(g, on, c, n));
      return seen.get(key)!;
    });
    const worst = Math.min(...sides.map((x) => x.cover)); if (worst < 0.45) continue;
    const mean = (f: (x: Side) => number) => sides.reduce((x, y) => x + f(y), 0) / 4;
    const strong = Math.min(...sides.map((x) => Math.abs(x.signed))) / (typical + 2); if (strong < 1.2) continue;
    const cover = mean((x) => x.cover), same = Math.abs(mean((x) => Math.sign(x.signed))); // all lighter, or all darker, inside
    all.push({ q, score: cover * cover * worst * Math.pow(Math.min(strong, 30), 0.6) * (1 - 0.55 * mean((x) => x.over)) * (0.7 + 0.3 * same) * Math.pow(a, 0.15) });
  }
  all.sort((a, b) => b.score - a.score);
  const kept: Quad[] = [];
  for (const { q } of all) { // skip near-copies of a better guess
    if (kept.length >= max) break;
    if (!kept.some((k) => k.every((p, i) => Math.hypot(p.x - q[i].x, p.y - q[i].y) < 0.03 * Math.max(w, h)))) kept.push(q);
  }
  if (!kept.length) return [];
  const big = gradient(blur(shrink(photo, 960))), k = big.w / w;
  return kept.map((q) => refine(big, q.map((p) => ({ x: p.x * k, y: (p.y * big.h) / h })) as Quad, Math.round(2.5 * k)).map((p) => ({ x: p.x / big.w, y: p.y / big.h })) as Quad);
}
