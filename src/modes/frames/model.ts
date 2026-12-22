import { uid, type FramesState, type Quad, type Surface, type SurfaceKind } from "../../store/session";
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

/** A copy of a shape with everything it shows, nudged so it doesn't sit exactly on top. */
export function duplicate(sel: Surface): Surface {
  const clone: Surface = JSON.parse(JSON.stringify(sel));
  return {
    ...clone, id: uid(), name: sel.name + " copy", locked: false,
    corners: sel.corners.map((c) => ({ x: c.x + 0.03, y: c.y + 0.03 })) as Quad,
    cells: clone.cells?.map((c) => ({ ...c, id: uid() })), masks: clone.masks?.map((m) => ({ ...m, id: uid() })),
    mesh: clone.mesh && { ...clone.mesh, pts: clone.mesh.pts.map((p) => ({ x: p.x + 0.03, y: p.y + 0.03 })) },
  };
}
