import type { Pt } from "../../store/session";

/** Where the resize/duplicate/delete bubble goes: centred just above the shape's highest point, kept on screen. */
export function selToolsPos(pts: Pt[], W: number, H: number) {
  const xs = pts.map((p) => p.x * W), top = Math.min(...pts.map((p) => p.y * H));
  const x = (Math.min(...xs) + Math.max(...xs)) / 2;
  return { x: Math.min(W - 74, Math.max(74, x)), y: Math.max(24, top - 34) };
}
