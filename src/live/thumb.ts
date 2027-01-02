// A small picture of the Map for a cue's button.
import type { Session } from "../store/session";
import { stageAspect } from "./projector";
import { drawMap } from "../modes/frames/mapPicture";

export function takeThumb(s: Session): string | undefined {
  if (s.mode !== "frames" || !s.frames.surfaces.length) return undefined;
  try {
    const pts = s.frames.surfaces.flatMap((x) => x.corners), a = stageAspect();
    const c = Object.assign(document.createElement("canvas"), { width: 240, height: 150 }), x = c.getContext("2d")!;
    // zoom in on the shapes, so a small frame on a big wall can still be made out
    const x0 = Math.min(...pts.map((p) => p.x)), x1 = Math.max(...pts.map((p) => p.x)), y0 = Math.min(...pts.map((p) => p.y)), y1 = Math.max(...pts.map((p) => p.y));
    const k = Math.min(240 / ((x1 - x0) * a * 1.12 || 1), 150 / ((y1 - y0) * 1.12 || 1)), H = Math.min(900, k), W = H * a;
    drawMap(x, { ...s, frames: { ...s.frames, blackout: false, test: false } }, Math.round(120 - ((x0 + x1) / 2) * W), Math.round(75 - ((y0 + y1) / 2) * H), W, H);
    return c.toDataURL("image/jpeg", 0.72);
  } catch { return undefined; }
}
