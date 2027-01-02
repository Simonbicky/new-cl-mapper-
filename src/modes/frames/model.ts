import { makeEffect } from "../fx/effects";
import { uid, type Effect, type FramesState, type Quad, type Surface, type SurfaceKind } from "../../store/session";
import { applyLayout, LAYOUTS } from "./layouts";
import { mapSurface, setCorners } from "./warp";
import { shapeLabel } from "./shapes";
import { addSolid, isTri, keepRound, third } from "./solids";

export const rect = (x: number, y: number, w: number, h: number): Quad => [
  { x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h },
];

export function makeSurface(kind: SurfaceKind, corners: Quad, name: string): Surface {
  return { id: uid(), name, kind, corners, fit: "fit", opacity: 1, brightness: 1, blend: "normal", locked: false };
}

export const blank = (): FramesState => ({ surfaces: [], test: false, blackout: false });

/** Three 6×4 portrait frames side by side, each already showing something. aspect: the picture's width ÷ height. */
export function threeFrames(aspect = 16 / 9): FramesState {
  const h = Math.min(0.56, (0.8 * aspect) / 2.3), w = (h * 2) / 3 / aspect, gap = w * 0.22, x0 = (1 - (3 * w + 2 * gap)) / 2, show = [makeEffect("aurora", "#46e08a"), makeEffect("starfield", "#ffffff"), makeEffect("water", "#3ec8ff")];
  return { ...blank(), surfaces: [0, 1, 2].map((i) => ({ ...makeSurface("frame", rect(x0 + i * (w + gap), (1 - h) / 2, w, h), `Frame ${i + 1}`), ...fxOn([show[i]]) })) };
}
/** A bass drum with a drum either side, for lining up on a real kit. */
export function drumKit(aspect = 16 / 9): FramesState {
  const h = 0.44, w = h / aspect, bass = { ...makeSurface("circle", rect(0.5 - w / 2, 0.44, w, h), "Bass drum"), ...fxOn([makeEffect("burst", "#4aa8ff"), makeEffect("trace", "#ffffff")]) };
  let f: FramesState = { ...blank(), surfaces: [bass] };
  for (const side of [-1, 1]) {
    const was = f.surfaces.length; f = addSolid(f, "cylinder", aspect); const made = f.surfaces.slice(was), pts = made.flatMap((s) => s.corners), mx = (Math.min(...pts.map((p) => p.x)) + Math.max(...pts.map((p) => p.x))) / 2, my = (Math.min(...pts.map((p) => p.y)) + Math.max(...pts.map((p) => p.y))) / 2;
    const to = { x: 0.5 + side * w * 1.1, y: 0.66 }, k = 0.62, name = side < 0 ? "Left drum" : "Right drum";
    f = { ...f, surfaces: [...f.surfaces.slice(0, was), ...made.map((s) => ({ ...mapSurface(s, (p) => ({ x: to.x + (p.x - mx) * k, y: to.y + (p.y - my) * k })), name: `${name} ${s.round === "lid" ? "top" : "side"}` }))] };
  }
  return f;
}

/** Adds a shape, optionally already split into windows. */
/** aspect: the picture's width ÷ height, so a new circle is round on the wall and not an oval. */
export function addSurface(s: FramesState, kind: SurfaceKind, layout?: string, aspect?: number): FramesState {
  const n = s.surfaces.length;
  const off = (n % 5) * 0.03;
  const corners = layout ? rect(0.25 + off, 0.25 + off, 0.46, 0.4) : kind === "frame" ? rect(0.36 + off, 0.25 + off, 0.24, 0.36) : aspect && kind !== "rect" ? rect(0.5 - 0.21 / aspect + off, 0.29 + off, 0.42 / aspect, 0.42) : rect(0.33 + off, 0.3 + off, 0.3, 0.3);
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

export const fxOn = (effects: Effect[]) => ({ content: { kind: "effects" as const, effects } });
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
/** Put a look on every side of a shape's box. */
export const dressBox = (list: Surface[], box: string, effects: () => Effect[]): Surface[] => list.map((s) => (s.box === box ? { ...s, ...fxOn(effects()), mediaId: undefined, cells: undefined } : s));

/** Sides of a box share corners. When one side has moved, bring the others along: shared corners stay joined, and moving or resizing the whole side takes the box with it. */
export function keepBox(was: Surface[], now: Surface[]): Surface[] {
  const old = new Map(was.map((s) => [s.id, s])), near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) < 1e-4 && Math.abs(a.y - b.y) < 1e-4;
  const moved = now.filter((s) => s.box && old.has(s.id) && s.corners.some((c, i) => !near(c, old.get(s.id)!.corners[i])));
  if (moved.length !== 1) return now;
  const s0 = moved[0], s = isTri(s0) ? { ...s0, corners: third(s0.corners) } : s0, o = old.get(s.id)!, all = s.corners.every((c, i) => !near(c, o.corners[i]));
  const mid = (q: Quad) => ({ x: q.reduce((a, c) => a + c.x / 4, 0), y: q.reduce((a, c) => a + c.y / 4, 0) }), m0 = mid(o.corners), m1 = mid(s.corners), d = (q: Quad) => Math.hypot(q[0].x - q[2].x, q[0].y - q[2].y), k = d(o.corners) > 1e-6 ? d(s.corners) / d(o.corners) : 1;
  const follow = (c: { x: number; y: number }) => ({ x: m1.x + (c.x - m0.x) * k, y: m1.y + (c.y - m0.y) * k });
  if (s.round) return keepRound(now, s, o, follow);
  return now.map((x) => {
    if (x.id === s.id) return s;
    if (x.box !== s.box || x.locked) return x;
    const to = x.corners.map((c) => { const i = o.corners.findIndex((q) => near(q, c)); return i >= 0 ? s.corners[i] : all ? follow(c) : c; }) as Quad; if (isTri(x)) to[1] = third(to)[1];
    return to.every((c, i) => c === x.corners[i]) ? x : setCorners(x, to);
  });
}

/** A copy of a shape with everything it shows, nudged so it doesn't sit exactly on top. */
export function duplicate(sel: Surface): Surface {
  const clone: Surface = JSON.parse(JSON.stringify(sel));
  return {
    ...clone, id: uid(), name: sel.name + " copy", locked: false, box: undefined, face: undefined, round: undefined, deep: undefined,
    corners: sel.corners.map((c) => ({ x: c.x + 0.03, y: c.y + 0.03 })) as Quad,
    cells: clone.cells?.map((c) => ({ ...c, id: uid() })), masks: clone.masks?.map((m) => ({ ...m, id: uid() })),
    mesh: clone.mesh && { ...clone.mesh, pts: clone.mesh.pts.map((p) => ({ x: p.x + 0.03, y: p.y + 0.03 })) },
  };
}

/** A copy of a shape, or of everything a 3D shape is made of. The one to select comes back too. */
export function copyOf(list: Surface[], sel: Surface): { made: Surface[]; sel: Surface } {
  if (!sel.box) { const d = duplicate(sel); return { made: [d], sel: d }; }
  const box = uid(), made = list.filter((x) => x.box === sel.box).map((x) => ({ ...duplicate(x), box, face: x.face, round: x.round, deep: x.deep }));
  return { made, sel: made[list.filter((x) => x.box === sel.box).findIndex((x) => x.id === sel.id)] };
}
