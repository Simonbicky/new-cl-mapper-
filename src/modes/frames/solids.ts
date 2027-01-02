// Solid things to project onto, each made of sides that meet. Flat sides share their corners. Round ones are worked out
// from the four corners of their side plus how deep the curve is, so they always stay joined.
import { uid, type FramesState, type Pt, type Quad, type Surface } from "../../store/session";
import { BOX_LOOKS, fxOn, makeSurface } from "./model";

export type SolidId = "box" | "pyramid" | "cylinder" | "ball" | "steps" | "room" | "walls" | "gem" | "house" | "cake";
export const SOLIDS: { id: SolidId; label: string; icon: string }[] = [
  { id: "box", label: "3D box", icon: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" }, { id: "cylinder", label: "Drum / tin", icon: "M4 7a8 3 0 0016 0a8 3 0 00-16 0v10a8 3 0 0016 0V7" },
  { id: "ball", label: "Ball", icon: "M12 3a9 9 0 100 18a9 9 0 000-18M7 8a7 7 0 014-2.6" }, { id: "cake", label: "Wedding cake", icon: "M8.5 5a3.5 1.2 0 007 0a3.5 1.2 0 00-7 0v4M15.5 5v4M6 10a6 1.8 0 0012 0a6 1.8 0 00-12 0v4.5M18 10v4.5M3 15.5a9 2.2 0 0018 0a9 2.2 0 00-18 0v4a9 2.2 0 0018 0v-4" },
  { id: "pyramid", label: "Pyramid", icon: "M12 3L3 17l9 4 9-4zM12 3v18" }, { id: "gem", label: "Gem", icon: "M12 2L4 11l8 11 8-11zM4 11l8 3 8-3M12 2v20" },
  { id: "house", label: "House", icon: "M3 11l10-1v11L3 19zM13 10l8 1v8l-8 2M13 10l4-7 4 8M17 3L7 4l-4 7" }, { id: "steps", label: "Steps", icon: "M4 21h16v-4H4zM4 17l1.5-3h13l1.5 3M5.5 14v-3.5h13V14M5.5 10.5L7 8h10l1.5 2.5M7 8V4.5h10V8" },
  { id: "walls", label: "Two walls", icon: "M12 3v18L4 18V6zM12 3l8 3v12l-8 3" }, { id: "room", label: "Room corner", icon: "M12 3v11l-9 4V5zM12 14l9 4V5l-9-2M3 18l9 4 9-4" },
];

const add = (...v: [Pt, number][]): Pt => ({ x: v.reduce((a, [p, k]) => a + p.x * k, 0), y: v.reduce((a, [p, k]) => a + p.y * k, 0) });
/** A three-cornered side: two corners and the point between them. The unused fourth corner keeps the picture square to them. */
export const third = (c: Quad): Quad => [c[0], add([c[0], 1], [c[2], 1], [c[3], -1]), c[2], c[3]];
export const isTri = (s: Pick<Surface, "box" | "kind">) => !!s.box && s.kind === "rtriangle";

/** The curved side of something round: even steps round it, so a picture wraps instead of stretching. */
export function wrapMesh(c: Quad, k: number): NonNullable<Surface["mesh"]> {
  const cols = 8, rows = 1, v = add([c[3], 0.5], [c[0], -0.5], [c[2], 0.5], [c[1], -0.5]), pts: Pt[] = [];
  for (const [a, b, deep] of [[c[0], c[1], k], [c[3], c[2], k * 1.12]] as [Pt, Pt, number][]) for (let i = 0; i <= cols; i++) { const th = (i / cols) * Math.PI, u = (1 - Math.cos(th)) / 2; pts.push(i === 0 ? a : i === cols ? b : add([a, 1 - u], [b, u], [v, deep * Math.sin(th)])); }
  return { cols, rows, pts };
}
/** The lid: an oval across the top of that side, as deep as its curve. */
export function lidOf(c: Quad, k: number): Quad { const v = add([c[3], 0.5 * k], [c[0], -0.5 * k], [c[2], 0.5 * k], [c[1], -0.5 * k]); return [add([c[0], 1], [v, -1]), add([c[1], 1], [v, -1]), add([c[1], 1], [v, 1]), add([c[0], 1], [v, 1])]; }
/** A picture pulled round a ball: bigger in the middle, squeezed at the edge. */
export function ballMesh(c: Quad): NonNullable<Surface["mesh"]> {
  const n = 8, pts: Pt[] = [];
  for (let r = 0; r <= n; r++) for (let q = 0; q <= n; q++) { const x = (q / n) * 2 - 1, y = (r / n) * 2 - 1, d = Math.hypot(x, y), s = d <= 1e-6 ? 1 : d < 1 ? Math.sin((d * Math.PI) / 2) / d : 1 / d /* the corners fold onto the rim, which keeps it smooth */, u = (x * s + 1) / 2, v = (y * s + 1) / 2; pts.push(add([c[0], (1 - u) * (1 - v)], [c[1], u * (1 - v)], [c[2], u * v], [c[3], (1 - u) * v])); }
  return { cols: n, rows: n, pts };
}
const near = (a: Pt, b: Pt) => Math.abs(a.x - b.x) < 1e-4 && Math.abs(a.y - b.y) < 1e-4;
/** Put a round thing back together after one part of it has moved. Dragging a corner of the lid sets how deep the curve is. */
export function keepRound(list: Surface[], s: Surface, old: Surface, follow: (c: Pt) => Pt): Surface[] {
  if (s.round === "ball") return list.map((x) => (x.id === s.id ? { ...s, mesh: ballMesh(s.corners) } : x));
  const side = list.find((x) => x.box === s.box && x.round === "side"); if (!side) return list;
  let c = s.round === "side" ? s.corners : side.corners, k = side.deep ?? 0.2;
  if (s.round === "lid") {
    const i = s.corners.findIndex((p, j) => !near(p, old.corners[j]));
    if (s.corners.every((p, j) => !near(p, old.corners[j]))) c = side.corners.map(follow) as Quad;
    else if (i >= 0) { const v = add([c[3], 0.5], [c[0], -0.5], [c[2], 0.5], [c[1], -0.5]), m = add([c[0], 0.5], [c[1], 0.5]), p = s.corners[i], d = v.x * v.x + v.y * v.y; k = Math.min(0.7, Math.max(0.02, d > 1e-9 ? Math.abs((p.x - m.x) * v.x + (p.y - m.y) * v.y) / d : k)); }
  }
  return list.map((x) => (x.box !== s.box ? x : x.round === "side" ? { ...x, corners: c, deep: k, mesh: wrapMesh(c, k) } : x.round === "lid" ? { ...x, corners: lidOf(c, k) } : x));
}

/** The side to pick first: the biggest one facing you, so what's added next to it is easy to see. */
export function frontOf(made: Surface[]): Surface {
  const size = (s: Surface) => { const [a, b, c, d] = s.corners; return (Math.abs((c.x - a.x) * (d.y - b.y) - (d.x - b.x) * (c.y - a.y)) / 2) * (isTri(s) ? 0.5 : 1) * (s.face === "top" ? 0.4 : 1); };
  return made.reduce((m, s) => (size(s) > size(m) * 1.01 ? s : m));
}
/** The edge as it's seen, without a triangle's spare corner. */
export const seenEdge = (s: Surface, edge: Pt[]): Pt[] => (isTri(s) ? s.corners.filter((_, i) => i !== 1) : edge);
/** Add one, a little along from the last. aspect: the picture's width ÷ height. */
export function addSolid(f: FramesState, id: SolidId, aspect: number): FramesState {
  const n = new Set(f.surfaces.map((s) => s.box).filter(Boolean)).size + 1, off = (n - 1) % 4, sx = Math.min(0.28, 0.24 / aspect), name = `${SOLIDS.find((s) => s.id === id)!.label} ${n}`;
  const P = (x: number, y: number): Pt => ({ x: 0.5 + off * 0.04 + x * sx, y: 0.5 + off * 0.02 + y * sx * aspect });
  const group = (sides: [string, NonNullable<Surface["face"]>, Partial<Surface> & { corners: Quad }][], called = name) => { const box = uid(); return sides.map(([part, face, p]) => ({ ...makeSurface(p.kind ?? "rect", p.corners, `${called}${part && ` ${part}`}`), ...fxOn(BOX_LOOKS[0].effects()), box, face, ...p })); };
  const q = (a: Pt, b: Pt, c: Pt, d: Pt) => ({ corners: [a, b, c, d] as Quad }), tri = (top: Pt, right: Pt, left: Pt) => ({ kind: "rtriangle" as const, corners: third([top, top, right, left]) });
  const round = (x: number, top: number, low: number, k: number, called = name) => { const c = [P(-x, top), P(x, top), P(x, low), P(-x, low)] as Quad; return group([["side", "round", { corners: c, round: "side", deep: k, mesh: wrapMesh(c, k) }], ["top", "top", { kind: "circle", corners: lidOf(c, k), round: "lid" }]], called); };
  let made: Surface[];
  switch (id) {
    case "pyramid": { const A = P(0, -1), L = P(-1, 0.55), F = P(0, 0.95), R = P(1, 0.55); made = group([["left", "left", tri(A, F, L)], ["right", "right", tri(A, R, F)]]); break; }
    case "gem": { const A = P(0, -1), L = P(-0.75, -0.15), F = P(0, 0.05), R = P(0.75, -0.15), B = P(0, 1); made = group([["upper left", "left", tri(A, F, L)], ["upper right", "right", tri(A, R, F)], ["lower left", "left", tri(L, F, B)], ["lower right", "right", tri(F, R, B)]]); break; }
    case "walls": { const T = P(0, -0.95), B = P(0, 0.95); made = group([["left", "left", q(P(-1.1, -0.7), T, B, P(-1.1, 0.7))], ["right", "right", q(T, P(1.1, -0.7), P(1.1, 0.7), B)]]); break; }
    case "room": { const T = P(0, -0.9), C = P(0, 0.25), L = P(-1.15, 0.65), R = P(1.15, 0.65); made = group([["left wall", "right", q(P(-1.15, -1), T, C, L)], ["right wall", "left", q(T, P(1.15, -1), R, C)], ["floor", "top", q(C, R, P(0, 1.1), L)]]); break; }
    case "house": { const F = P(0.1, -0.15), f = P(0.1, 0.95), R = P(1, -0.25), r = P(1, 0.75), L = P(-1.1, -0.25), l = P(-1.1, 0.75), K = P(0.55, -0.95), J = P(-0.65, -1); made = group([["side wall", "left", q(L, F, f, l)], ["front", "right", q(F, R, r, f)], ["gable", "right", tri(K, R, F)], ["roof", "top", q(J, K, F, L)]]); break; }
    case "steps": {
      made = []; const sides: Parameters<typeof group>[0] = []; let w = 1.15, y = 1;
      for (let i = 1; i <= 3; i++) { const up = 0.4 * (1 - i * 0.06), back = w * 0.9; sides.push([`${i} front`, "front", q(P(-w, y - up), P(w, y - up), P(w, y), P(-w, y))]); y -= up; sides.push([`${i} top`, "top", q(P(-back, y - 0.24), P(back, y - 0.24), P(w, y), P(-w, y))]); y -= 0.24; w = back; }
      made = group(sides); break;
    }
    case "ball": { const c = [P(-0.85, -0.85), P(0.85, -0.85), P(0.85, 0.85), P(-0.85, 0.85)] as Quad; made = group([["", "ball", { kind: "circle", corners: c, round: "ball", mesh: ballMesh(c) }]]); break; }
    case "cylinder": made = round(0.9, -0.5, 0.55, 0.26); break;
    case "cake": made = [...round(1.05, 0.35, 0.95, 0.36, `${name} bottom`), ...round(0.75, -0.25, 0.35, 0.26, `${name} middle`), ...round(0.45, -0.85, -0.25, 0.17, `${name} top`)]; break;
    default: { const T = P(0, -1.02), R = P(1, -0.52), F = P(0, -0.02), L = P(-1, -0.52), low = (p: Pt) => ({ x: p.x, y: p.y + 1.05 * sx * aspect }); made = group([["left", "left", q(L, F, low(F), low(L))], ["right", "right", q(F, R, low(R), low(F))], ["top", "top", q(L, T, R, F)]]); }
  }
  return { ...f, surfaces: [...f.surfaces, ...made] };
}
