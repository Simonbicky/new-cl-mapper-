// Snapping for the Frames stage: corners click onto other shapes' corners, and edges onto the stage
// edges and centre lines, so neighbouring frames line up without fiddling.
import type { Pt } from "../../store/session";

export type Guides = { x: number[]; y: number[] };
const R = 14; // px

/** Snap one point; returns the point and any guide lines it snapped to. */
export function snapPoint(p: Pt, targets: Pt[], W: number, H: number): { p: Pt; g: Guides } {
  let best: Pt | null = null, d = R;
  for (const t of targets) { const dd = Math.hypot((t.x - p.x) * W, (t.y - p.y) * H); if (dd < d) { d = dd; best = t; } }
  if (best) return { p: { ...best }, g: { x: [best.x], y: [best.y] } };
  const xs = [0, 0.5, 1, ...targets.map((t) => t.x)], ys = [0, 0.5, 1, ...targets.map((t) => t.y)];
  const nx = xs.reduce((a, v) => (Math.abs(v - p.x) * W < Math.abs(a - p.x) * W ? v : a), Infinity);
  const ny = ys.reduce((a, v) => (Math.abs(v - p.y) * H < Math.abs(a - p.y) * H ? v : a), Infinity);
  const sx = Math.abs(nx - p.x) * W < R, sy = Math.abs(ny - p.y) * H < R;
  return { p: { x: sx ? nx : p.x, y: sy ? ny : p.y }, g: { x: sx ? [nx] : [], y: sy ? [ny] : [] } };
}

/** Snap a moving group of points (a whole shape) by the smallest nudge that lines one of them up. */
export function snapMove(pts: Pt[], targets: Pt[], W: number, H: number): { dx: number; dy: number; g: Guides } {
  let bx: number | null = null, by: number | null = null, gx: number[] = [], gy: number[] = [];
  for (const p of pts) {
    const s = snapPoint(p, targets, W, H);
    const dx = s.p.x - p.x, dy = s.p.y - p.y;
    if (s.g.x.length && (bx === null || Math.abs(dx) < Math.abs(bx))) { bx = dx; gx = s.g.x; }
    if (s.g.y.length && (by === null || Math.abs(dy) < Math.abs(by))) { by = dy; gy = s.g.y; }
  }
  return { dx: bx ?? 0, dy: by ?? 0, g: { x: gx, y: gy } };
}
