// Mesh warp: a grid of points you drag to bend a shape onto a curved surface (a pillar, an arch, a drum).
// Between the points the picture follows a smooth Catmull-Rom curve, so a few points give a clean bend.
import type { Pt, Quad, Surface } from "../../store/session";
import { apply, homography } from "./homography";

export type Mesh = NonNullable<Surface["mesh"]>;

/** An n × n grid laid over the shape's current corners. */
export function makeMesh(corners: Quad, n: number): Mesh {
  const cols = n - 1, rows = n - 1;
  const h = homography([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }], corners);
  const pts: Pt[] = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const u = { x: c / cols, y: r / rows };
    pts.push(h ? apply(h, u) : { x: corners[0].x + u.x * (corners[1].x - corners[0].x), y: corners[0].y + u.y * (corners[3].y - corners[0].y) });
  }
  return { cols, rows, pts };
}

/** The four outer corners of a mesh (TL, TR, BR, BL), to keep the shape's corners in step. */
export const meshCorners = (m: Mesh): Quad => [m.pts[0], m.pts[m.cols], m.pts[(m.rows + 1) * (m.cols + 1) - 1], m.pts[m.rows * (m.cols + 1)]];

const cr = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);

/** A point on the smooth surface through the grid, for u, v in 0–1. */
export function meshPoint(m: Mesh, u: number, v: number): Pt {
  const W = m.cols + 1, H = m.rows + 1;
  // grid point with straight-line extension past the edges, so the ends don't flatten
  const g = (r: number, c: number): Pt => {
    if (c < 0) { const a = g(r, 0), b = g(r, 1); return { x: 2 * a.x - b.x, y: 2 * a.y - b.y }; }
    if (c > m.cols) { const a = g(r, m.cols), b = g(r, m.cols - 1); return { x: 2 * a.x - b.x, y: 2 * a.y - b.y }; }
    if (r < 0) { const a = g(0, c), b = g(1, c); return { x: 2 * a.x - b.x, y: 2 * a.y - b.y }; }
    if (r > m.rows) { const a = g(m.rows, c), b = g(m.rows - 1, c); return { x: 2 * a.x - b.x, y: 2 * a.y - b.y }; }
    return m.pts[r * W + c];
  };
  const fu = Math.min(m.cols - 1e-9, Math.max(0, u * m.cols)), fv = Math.min(m.rows - 1e-9, Math.max(0, v * m.rows));
  const c0 = Math.floor(fu), r0 = Math.floor(fv), tu = fu - c0, tv = fv - r0;
  if (m.cols === 1 && m.rows === 1) { // just corners: plain bilinear
    const [a, b, c, d] = [g(0, 0), g(0, 1), g(1, 1), g(1, 0)];
    return { x: (a.x * (1 - u) + b.x * u) * (1 - v) + (d.x * (1 - u) + c.x * u) * v, y: (a.y * (1 - u) + b.y * u) * (1 - v) + (d.y * (1 - u) + c.y * u) * v };
  }
  const row = (r: number): Pt => { const p = [-1, 0, 1, 2].map((k) => g(r, c0 + k)); return { x: cr(p[0].x, p[1].x, p[2].x, p[3].x, tu), y: cr(p[0].y, p[1].y, p[2].y, p[3].y, tu) }; };
  const q = [-1, 0, 1, 2].map((k) => row(r0 + k));
  void H;
  return { x: cr(q[0].x, q[1].x, q[2].x, q[3].x, tv), y: cr(q[0].y, q[1].y, q[2].y, q[3].y, tv) };
}

/** The outline of a mesh, for tapping and moving the shape. */
export function meshOutline(m: Mesh, steps = 12): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < steps; i++) out.push(meshPoint(m, i / steps, 0));
  for (let i = 0; i < steps; i++) out.push(meshPoint(m, 1, i / steps));
  for (let i = steps; i > 0; i--) out.push(meshPoint(m, i / steps, 1));
  for (let i = steps; i > 0; i--) out.push(meshPoint(m, 0, i / steps));
  return out;
}
