import type { Pt } from "../../store/session";

/** Where the resize/duplicate/delete bubble goes: centred just above the shape, or just under it when that would put it among the buttons at the top of the screen. */
export function selToolsPos(pts: Pt[], W: number, H: number, clear = 0) {
  const xs = pts.map((p) => p.x * W), top = Math.min(...pts.map((p) => p.y * H));
  const x = (Math.min(...xs) + Math.max(...xs)) / 2;
  const low = Math.max(...pts.map((p) => p.y * H)), above = top - 36;
  return { x: Math.min(W - 138, Math.max(138, x)), y: above >= clear + 24 ? above : clear ? Math.min(H - 30, Math.max(clear + 28, low + 40)) : Math.max(24, above) };
}
