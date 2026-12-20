import { uid, type FramesState, type Quad, type Surface, type SurfaceKind } from "../../store/session";

const rect = (x: number, y: number, w: number, h: number): Quad => [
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

const NAMES: Record<SurfaceKind, string> = { frame: "Frame", rect: "Rectangle", circle: "Circle", triangle: "Triangle" };

export function addSurface(s: FramesState, kind: SurfaceKind): FramesState {
  const n = s.surfaces.length;
  const off = (n % 5) * 0.03;
  const corners = kind === "frame" ? rect(0.36 + off, 0.25 + off, 0.24, 0.36) : rect(0.33 + off, 0.3 + off, 0.3, 0.3);
  return { ...s, surfaces: [...s.surfaces, makeSurface(kind, corners, `${NAMES[kind]} ${n + 1}`)] };
}
