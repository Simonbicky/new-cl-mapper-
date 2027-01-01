import { makeEffect } from "../fx/effects";
import { uid, type Effect, type FramesState, type Quad, type Surface, type SurfaceKind } from "../../store/session";
import { applyLayout, LAYOUTS } from "./layouts";
import { setCorners } from "./warp";
import { shapeLabel } from "./shapes";

export const rect = (x: number, y: number, w: number, h: number): Quad => [
  { x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h },
];

export function makeSurface(kind: SurfaceKind, corners: Quad, name: string): Surface {
  return { id: uid(), name, kind, corners, fit: "fit", opacity: 1, brightness: 1, blend: "normal", locked: false };
}

export const blank = (): FramesState => ({ surfaces: [], test: false, blackout: false });

/** Three 6×4 portrait frames side by side. */
export function threeFrames(): FramesState {
  const w = 0.24, h = 0.42, gap = 0.06, x0 = (1 - (3 * w + 2 * gap)) / 2;
  return {
    ...blank(),
    surfaces: [0, 1, 2].map((i) => makeSurface("frame", rect(x0 + i * (w + gap), 0.22, w, h), `Frame ${i + 1}`)),
  };
}

/** Adds a shape, optionally already split into windows. */
export function addSurface(s: FramesState, kind: SurfaceKind, layout?: string): FramesState {
  const n = s.surfaces.length;
  const off = (n % 5) * 0.03;
  const corners = layout ? rect(0.25 + off, 0.25 + off, 0.46, 0.4) : kind === "frame" ? rect(0.36 + off, 0.25 + off, 0.24, 0.36) : rect(0.33 + off, 0.3 + off, 0.3, 0.3);
  let surf = makeSurface(kind, corners, `${layout ? LAYOUTS.find((l) => l.id === layout)?.label ?? "Frame" : shapeLabel(kind)} ${n + 1}`);
  if (layout) surf = applyLayout(surf, layout);
  return { ...s, surfaces: [...s.surfaces, surf] };
}

/** A shape drawn by tapping its corners on the stage: a box round it, with the outline inside. */
export function drawnSurface(pts: { x: number; y: number }[], n: number): Surface {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(0.02, Math.max(...xs) - x0), h = Math.max(0.02, Math.max(...ys) - y0);
  return { ...makeSurface("rect", rect(x0, y0, w, h), `My shape ${n}`), outline: pts.map((p) => ({ x: (p.x - x0) / w, y: (p.y - y0) / h })) };
}

/** Move one corner (or the whole shape) by tiny steps: about a pixel each on a 1024-wide projector. */
export function nudgeShape(s: Surface, corner: number | undefined, dx: number, dy: number): Surface {
  if (s.locked) return s;
  return setCorners(s, s.corners.map((c, i) => (corner === undefined || corner === i ? { x: c.x + dx / 1000, y: c.y + dy / 1000 } : c)) as Quad);
}

const fxOn = (effects: Effect[]) => ({ content: { kind: "effects" as const, effects } });
/** One-tap looks for the three sides of a box. */
export const BOX_LOOKS: { name: string; effects: () => Effect[] }[] = [
  { name: "Colour + outline", effects: () => [makeEffect("facet", "#ff3b6b"), makeEffect("trace", "#ffffff")] },
  { name: "Outline only", effects: () => [makeEffect("trace", "#ffffff")] },
  { name: "Hollow", effects: () => [makeEffect("hollow", "#3e7bff")] },
  { name: "Blocks", effects: () => [makeEffect("blocks", "#4aa8ff")] },
  { name: "Light lines", effects: () => [makeEffect("lines", "#ffffff")] },
  { name: "Chase", effects: () => [makeEffect("chase", "#4de1ff"), makeEffect("trace", "#ffffff", { intensity: 0.7 })] },
  { name: "Strobe", effects: () => [makeEffect("strobe", "#ffffff"), makeEffect("trace", "#ffffff")] },
];
/** The top and two sides of a box, seen from a corner, for dragging onto a real one. aspect: the picture's width ÷ height. */
export function addBox(f: FramesState, aspect: number): FramesState {
  const n = new Set(f.surfaces.map((s) => s.box).filter(Boolean)).size + 1, box = uid(), cx = 0.5 + ((n - 1) % 4) * 0.05, y0 = 0.2 + ((n - 1) % 4) * 0.03, sx = Math.min(0.3, 0.24 / aspect), dy = sx * aspect * 0.5, H = sx * aspect * 1.05;
  const T = { x: cx, y: y0 }, R = { x: cx + sx, y: y0 + dy }, F = { x: cx, y: y0 + 2 * dy }, L = { x: cx - sx, y: y0 + dy }, low = (p: { x: number; y: number }) => ({ x: p.x, y: p.y + H });
  const side = (face: "top" | "left" | "right", c: Quad) => ({ ...makeSurface("rect", c, `Box ${n} ${face}`), ...fxOn(BOX_LOOKS[0].effects()), box, face });
  return { ...f, surfaces: [...f.surfaces, side("left", [L, F, low(F), low(L)]), side("right", [F, R, low(R), low(F)]), side("top", [L, T, R, F])] };
}
/** Put a look on every side of a shape's box. */
export const dressBox = (list: Surface[], box: string, effects: () => Effect[]): Surface[] => list.map((s) => (s.box === box ? { ...s, ...fxOn(effects()), mediaId: undefined, cells: undefined } : s));

/** Sides of a box share corners. When one side has moved, bring the others along: shared corners stay joined, and moving or resizing the whole side takes the box with it. */
export function keepBox(was: Surface[], now: Surface[]): Surface[] {
  const old = new Map(was.map((s) => [s.id, s])), near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) < 1e-4 && Math.abs(a.y - b.y) < 1e-4;
  const moved = now.filter((s) => s.box && old.has(s.id) && s.corners.some((c, i) => !near(c, old.get(s.id)!.corners[i])));
  if (moved.length !== 1) return now;
  const s = moved[0], o = old.get(s.id)!, all = s.corners.every((c, i) => !near(c, o.corners[i]));
  const mid = (q: Quad) => ({ x: q.reduce((a, c) => a + c.x / 4, 0), y: q.reduce((a, c) => a + c.y / 4, 0) }), m0 = mid(o.corners), m1 = mid(s.corners), d = (q: Quad) => Math.hypot(q[0].x - q[2].x, q[0].y - q[2].y), k = d(o.corners) > 1e-6 ? d(s.corners) / d(o.corners) : 1;
  return now.map((x) => {
    if (x.box !== s.box || x.id === s.id || x.locked) return x;
    const to = x.corners.map((c) => { const i = o.corners.findIndex((q) => near(q, c)); return i >= 0 ? s.corners[i] : all ? { x: m1.x + (c.x - m0.x) * k, y: m1.y + (c.y - m0.y) * k } : c; }) as Quad;
    return to.every((c, i) => c === x.corners[i]) ? x : setCorners(x, to);
  });
}

/** A copy of a shape with everything it shows, nudged so it doesn't sit exactly on top. */
export function duplicate(sel: Surface): Surface {
  const clone: Surface = JSON.parse(JSON.stringify(sel));
  return {
    ...clone, id: uid(), name: sel.name + " copy", locked: false, box: undefined,
    corners: sel.corners.map((c) => ({ x: c.x + 0.03, y: c.y + 0.03 })) as Quad,
    cells: clone.cells?.map((c) => ({ ...c, id: uid() })), masks: clone.masks?.map((m) => ({ ...m, id: uid() })),
    mesh: clone.mesh && { ...clone.mesh, pts: clone.mesh.pts.map((p) => ({ x: p.x + 0.03, y: p.y + 0.03 })) },
  };
}
