// Real frame sizes: shapes made at the true proportions of a physical frame, before any warping.
import type { Pt, Quad, Surface } from "../../store/session";
import { makeMesh } from "./mesh";
import { makeSurface, rect } from "./model";
import type { Wall } from "./wall";
import { boundsOf, mapSurface, surfaceOutline } from "./warp";

export type Unit = "in" | "cm";
export type Arrange = "single" | "across" | "stacked";
export const toCm = (v: number, u: Unit) => (u === "in" ? v * 2.54 : v);
export const fromCm = (v: number, u: Unit) => Math.round((u === "in" ? v / 2.54 : v) * 100) / 100;

/** Common photo-frame sizes, landscape, in cm. */
export const FRAME_SIZES: { id: string; label: string; w: number; h: number }[] = [
  { id: "6x4", label: "6 × 4 in", w: 15.24, h: 10.16 }, { id: "7x5", label: "7 × 5 in", w: 17.78, h: 12.7 },
  { id: "8x6", label: "8 × 6 in", w: 20.32, h: 15.24 }, { id: "10x8", label: "10 × 8 in", w: 25.4, h: 20.32 },
  { id: "12x8", label: "12 × 8 in", w: 30.48, h: 20.32 }, { id: "a5", label: "A5", w: 21, h: 14.8 },
  { id: "a4", label: "A4", w: 29.7, h: 21 }, { id: "a3", label: "A3", w: 42, h: 29.7 },
];

export type RealSpec = { w: number; h: number; arrange: Arrange; count: number; gap: number }; // cm

/** Stage pixels per cm used by an earlier real-size shape, so new frames come out in scale with it. */
function currentScale(existing: Surface[], W: number): number | undefined {
  const s = [...existing].reverse().find((x) => x.real);
  if (!s) return undefined;
  const b = boundsOf(s.corners);
  return ((b.x1 - b.x0) * W) / s.real!.w;
}

/** One, a row or a stack of frames, centred. True size when the projection has been measured; otherwise only in proportion, filling the stage. */
export function realFrames(spec: RealSpec, W: number, H: number, existing: Surface[] = [], wall?: Wall): Surface[] {
  const n = spec.arrange === "single" ? 1 : Math.max(2, Math.round(spec.count)), row = spec.arrange !== "stacked";
  const tw = row ? n * spec.w + (n - 1) * spec.gap : spec.w, th = row ? spec.h : n * spec.h + (n - 1) * spec.gap;
  const fit = Math.min((0.84 * W) / tw, (0.62 * H) / th), had = currentScale(existing, W);
  const k = had && had <= fit * 1.15 ? had : fit;
  const kx = wall ? 1 / wall.across : k / W, ky = wall ? 1 / wall.down : k / H; // stage fractions per cm
  const x0 = (1 - tw * kx) / 2, y0 = 0.44 - (th * ky) / 2;
  return Array.from({ length: n }, (_, i) => ({
    ...makeSurface("rect", rect(x0 + (row ? i * (spec.w + spec.gap) * kx : 0), y0 + (row ? 0 : i * (spec.h + spec.gap) * ky), spec.w * kx, spec.h * ky), `Frame ${existing.length + i + 1}`),
    real: { w: spec.w, h: spec.h },
  }));
}

/** Give a shape a real frame's proportions: same middle, squared up again. True size if the projection has been measured, else about the size it was. */
export function resizeReal(s: Surface, w: number, h: number, W: number, H: number, wall?: Wall): Surface {
  const b = boundsOf(s.corners), bw = (b.x1 - b.x0) * W, bh = (b.y1 - b.y0) * H;
  const k = Math.min(Math.sqrt((bw * bh) / (w * h)), (0.96 * W) / w, (0.96 * H) / h), fw = wall ? w / wall.across : (w * k) / W, fh = wall ? h / wall.down : (h * k) / H;
  const corners = rect((b.x0 + b.x1 - fw) / 2, (b.y0 + b.y1 - fh) / 2, fw, fh) as Quad;
  return { ...s, corners, real: { w, h }, mesh: s.mesh && makeMesh(corners, s.mesh.cols + 1) };
}

/** Keep a resize sensible: never too small to pick up again, never more than three stages across. */
function limit(pts: Pt[], k: number): number {
  const b = boundsOf(pts), size = Math.max(b.x1 - b.x0, b.y1 - b.y0);
  return Math.min(Math.max(1, 3 / size), Math.max(Math.min(1, 0.04 / size), k));
}

/** Bigger or smaller about the middle, keeping proportions and any warp. `move` also slides it (two-finger pinch). */
export function scaleSurface(s: Surface, k: number, move: Pt = { x: 0, y: 0 }): Surface {
  if (s.locked) return s;
  const pts = surfaceOutline(s), b = boundsOf(pts), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, q = limit(pts, k);
  // the middle stays on the stage, so a shape can't be lost off the edge
  const on = (v: number, d: number) => Math.min(Math.max(1, v), Math.max(Math.min(0, v), v + d));
  const nx = on(cx, move.x), ny = on(cy, move.y);
  return mapSurface(s, (p) => ({ x: nx + (p.x - cx) * q, y: ny + (p.y - cy) * q }));
}

/** Everything on the map bigger or smaller together, keeping the spacing in scale. Locked shapes stay put. */
export function scaleAll(list: Surface[], k: number): Surface[] {
  const pts = list.filter((s) => !s.locked).flatMap(surfaceOutline);
  if (!pts.length) return list;
  const b = boundsOf(pts), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, q = limit(pts, k);
  return list.map((s) => (s.locked ? s : mapSurface(s, (p) => ({ x: cx + (p.x - cx) * q, y: cy + (p.y - cy) * q }))));
}

/** Bring a frame that was added by size to its true size on the wall, about its middle, keeping any warp. */
export function toTrueSize(s: Surface, wall: Wall): Surface {
  if (!s.real || s.locked) return s;
  const b = boundsOf(s.corners), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const kx = s.real.w / wall.across / (b.x1 - b.x0), ky = s.real.h / wall.down / (b.y1 - b.y0);
  return mapSurface(s, (p) => ({ x: cx + (p.x - cx) * kx, y: cy + (p.y - cy) * ky }));
}
