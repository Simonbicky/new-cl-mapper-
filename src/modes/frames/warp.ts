// Where every point of a shape's flat picture lands on the stage. The outline, the tap area and the fill
// all come from here, so they can't disagree. (The fill used to be a CSS matrix3d, and WebKit could drop
// its perspective part, which threw the picture outside the outline.)
import type { Pt, Quad, Surface } from "../../store/session";
import { apply, homography } from "./homography";
import { meshCorners, meshOutline, meshPoint } from "./mesh";

export const UNIT: Quad = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
export const N = 24; // squares per side for curved shapes

const area2 = (a: Pt, b: Pt, c: Pt) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const mix = (...v: [Pt, number][]): Pt => ({ x: v.reduce((a, [p, k]) => a + p.x * k, 0), y: v.reduce((a, [p, k]) => a + p.y * k, 0) });

/** For a dented four-corner shape: the diagonal that cuts it into two triangles lying inside it. Null if the sides cross. */
export function splitOf(c: Quad): "02" | "13" | null {
  if (area2(c[0], c[1], c[2]) * area2(c[0], c[2], c[3]) >= 0) return "02";
  if (area2(c[0], c[1], c[3]) * area2(c[1], c[2], c[3]) >= 0) return "13";
  return null;
}

/** A point of the flat picture (0–1) → the stage, for four corners in any arrangement. */
export function quadMap(c: Quad): (u: number, v: number) => Pt {
  const h = homography(UNIT, c);
  if (h) return (u, v) => apply(h, { x: u, y: v }); // true perspective
  const d = splitOf(c);
  if (d === "02") return (u, v) => (u >= v ? mix([c[0], 1 - u], [c[1], u - v], [c[2], v]) : mix([c[0], 1 - v], [c[2], u], [c[3], v - u]));
  if (d === "13") return (u, v) => (u + v <= 1 ? mix([c[0], 1 - u - v], [c[1], u], [c[3], v]) : mix([c[2], u + v - 1], [c[1], 1 - v], [c[3], 1 - u]));
  return (u, v) => mix([c[0], (1 - u) * (1 - v)], [c[1], u * (1 - v)], [c[2], u * v], [c[3], (1 - u) * v]);
}

export const surfaceMap = (s: Pick<Surface, "corners" | "mesh">) => (s.mesh ? (u: number, v: number) => meshPoint(s.mesh!, u, v) : quadMap(s.corners));

/** The edge of the shape on the stage: what the dashed outline shows and what the fill is cut to. */
export const surfaceOutline = (s: Pick<Surface, "corners" | "mesh">): Pt[] => (s.mesh ? meshOutline(s.mesh, N) : s.corners);

/** Triangles for the graphics chip: x, y on the stage (0–1), the perspective weight w, and where in the picture each corner comes from. */
export type Geo = { pos: [number, number, number][]; uv: [number, number][]; idx: number[] };
export function surfaceGeo(s: Pick<Surface, "corners" | "mesh">): Geo {
  if (!s.mesh) {
    const h = homography(UNIT, s.corners), d = h ? "02" : splitOf(s.corners);
    if (d) return {
      pos: s.corners.map((p, i) => [p.x, p.y, h ? h[6] * UNIT[i].x + h[7] * UNIT[i].y + 1 : 1]),
      uv: UNIT.map((p) => [p.x, p.y]), idx: d === "02" ? [0, 1, 2, 0, 2, 3] : [0, 1, 3, 1, 2, 3],
    };
  }
  const at = surfaceMap(s), g: Geo = { pos: [], uv: [], idx: [] };
  for (let r = 0; r <= N; r++) for (let k = 0; k <= N; k++) { const p = at(k / N, r / N); g.pos.push([p.x, p.y, 1]); g.uv.push([k / N, r / N]); }
  for (let r = 0; r < N; r++) for (let k = 0; k < N; k++) { const a = r * (N + 1) + k; g.idx.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); }
  return g;
}

/** Move a shape's points, corners and mesh together. */
export const mapSurface = (s: Surface, f: (p: Pt) => Pt): Surface => ({ ...s, corners: s.corners.map(f) as Quad, mesh: s.mesh && { ...s.mesh, pts: s.mesh.pts.map(f) } });

/** Put a shape's four corners somewhere new. A mesh is carried along, keeping its bends. */
export function setCorners(s: Surface, to: Quad): Surface {
  if (!s.mesh) return { ...s, corners: to };
  const m = s.mesh, from = meshCorners(m), d = to.map((p, i) => ({ x: p.x - from[i].x, y: p.y - from[i].y }));
  const pts = m.pts.map((p, i) => {
    const u = (i % (m.cols + 1)) / m.cols, v = Math.floor(i / (m.cols + 1)) / m.rows;
    const q = mix([d[0], (1 - u) * (1 - v)], [d[1], u * (1 - v)], [d[2], u * v], [d[3], (1 - u) * v]);
    return { x: p.x + q.x, y: p.y + q.y };
  });
  return { ...s, corners: to, mesh: { ...m, pts } };
}

export type Box = { x0: number; y0: number; x1: number; y1: number };
export function boundsOf(pts: Pt[]): Box {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}
