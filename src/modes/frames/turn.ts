// Turning, flipping and placing whole shapes. Angles are true on the wall: the sums are done in the picture's real
// proportions, so a square stays square as it turns. Every side of a 3D shape goes together.
import type { Pt, Surface } from "../../store/session";
import { rect } from "./model";
import { makeMesh } from "./mesh";
import { boundsOf, mapSurface, surfaceOutline } from "./warp";

const group = (list: Surface[], s: Surface) => list.filter((x) => x.id === s.id || (!!s.box && x.box === s.box));
export const middleOf = (parts: Surface[]): Pt => { const b = boundsOf(parts.flatMap(surfaceOutline)); return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }; };
const change = (list: Surface[], s: Surface, f: (p: Pt) => Pt, more: Partial<Surface> = {}): Surface[] => {
  if (s.locked) return list;
  const on = new Set(group(list, s).map((x) => x.id)); return list.map((x) => (on.has(x.id) ? { ...mapSurface(x, f), ...more } : x));
};
const wrap = (d: number) => { const r = ((((d + 180) % 360) + 360) % 360) - 180; return Math.abs(r) < 0.05 ? undefined : Math.round(r * 10) / 10; };
/** Turn by some degrees, clockwise, about the middle (or a fixed point, so a long drag doesn't drift). aspect: the picture's width ÷ height. */
export function turnShape(list: Surface[], s: Surface, deg: number, aspect: number, about = middleOf(group(list, s))): Surface[] {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a);
  return change(list, s, (p) => { const x = (p.x - about.x) * aspect, y = p.y - about.y; return { x: about.x + (x * c - y * n) / aspect, y: about.y + x * n + y * c }; }, { turn: wrap((s.turn ?? 0) + deg) });
}
/** Mirror the shape and what's in it. */
export function flipShape(list: Surface[], s: Surface, way: "x" | "y"): Surface[] {
  const m = middleOf(group(list, s)); return change(list, s, (p) => (way === "x" ? { x: 2 * m.x - p.x, y: p.y } : { x: p.x, y: 2 * m.y - p.y }), { turn: wrap(-(s.turn ?? 0)) });
}
/** To the middle of the picture. */
export function centreShape(list: Surface[], s: Surface): Surface[] { const m = middleOf(group(list, s)); return change(list, s, (p) => ({ x: p.x + 0.5 - m.x, y: p.y + 0.5 - m.y })); }
/** Stretch one flat shape over the whole picture. */
export const fillPicture = (s: Surface): Surface => { const corners = rect(0, 0, 1, 1); return { ...s, corners, turn: undefined, mesh: s.mesh && makeMesh(corners, s.mesh.cols + 1) }; };
/** Undo the warping: an upright rectangle again, the same size and in the same place. */
export function squareUp(s: Surface, aspect: number): Surface {
  const q = s.corners, len = (a: Pt, b: Pt) => Math.hypot((a.x - b.x) * aspect, a.y - b.y), w = (len(q[0], q[1]) + len(q[3], q[2])) / 2 / aspect, h = (len(q[0], q[3]) + len(q[1], q[2])) / 2, m = middleOf([s]);
  const corners = rect(m.x - w / 2, m.y - h / 2, w, h); return { ...s, corners, turn: undefined, mesh: s.mesh && makeMesh(corners, s.mesh.cols + 1) };
}
/** While dragging: lands on a right angle or 45° when it's close. */
export const nearAngle = (from: number, by: number, snap: boolean) => { if (!snap) return by; const at = from + by, near = Math.round(at / 45) * 45; return Math.abs(at - near) < 4 ? near - from : by; };
/** The picture has changed shape (a phone stood on its end): keep every shape's own proportions, and bring them in if they'd fall off the sides. */
export function refit(list: Surface[], from: number, to: number): Surface[] {
  if (!list.length || Math.abs(from - to) < 0.01) return list;
  const pts = list.flatMap(surfaceOutline), k = from / to, far = (n: number[]) => Math.max(0.01, ...n.map((v) => Math.abs(v - 0.5)));
  const was = Math.max(0.5, far(pts.map((p) => p.x)), far(pts.map((p) => p.y))), now = Math.max(far(pts.map((p) => p.x)) * k, far(pts.map((p) => p.y))), z = Math.min(1, was / now);
  return list.map((s) => mapSurface(s, (p) => ({ x: 0.5 + (p.x - 0.5) * k * z, y: 0.5 + (p.y - 0.5) * z })));
}
