// The whole Map on one canvas, for the pictures on cue buttons.
import type { Session } from "../../store/session";
import { beatAt } from "../fx/tempo";
import { drawWarped } from "./glWarp";
import { paintSurface } from "./surfaceCanvas";
import { surfaceGeo, surfaceOutline } from "./warp";

const bent = document.createElement("canvas"), flat = document.createElement("canvas");
const MIX: Record<string, GlobalCompositeOperation> = { screen: "screen", multiply: "multiply", add: "lighter", "plus-lighter": "lighter" };
export function drawMap(ctx: CanvasRenderingContext2D, session: Session, x: number, y: number, W: number, H: number) {
  ctx.fillStyle = "#000"; ctx.fillRect(x, y, W, H);
  if (session.frames.blackout) return;
  W = Math.round(W); H = Math.round(H);
  if (bent.width !== W || bent.height !== H) { bent.width = W; bent.height = H; }
  const b = bent.getContext("2d")!, f = flat.getContext("2d")!, beat = beatAt(performance.now(), session.fx.bpm);
  for (const s of session.frames.surfaces) {
    if (s.hidden) continue;
    const q = s.corners, len = (i: number, j: number) => Math.hypot((q[i].x - q[j].x) * W, (q[i].y - q[j].y) * H);
    const w = Math.max(16, Math.round((len(0, 1) + len(3, 2)) / 2)), h = Math.max(16, Math.round((len(0, 3) + len(1, 2)) / 2));
    if (flat.width !== w || flat.height !== h) { flat.width = w; flat.height = h; }
    f.setTransform(1, 0, 0, 1, 0, 0);
    paintSurface(f, s, w, h, beat, 1, [], session.frames.test, false);
    drawWarped(b, flat, surfaceGeo(s), surfaceOutline(s), (px, py) => ({ x: px * W, y: py * H }));
    ctx.globalAlpha = s.opacity; ctx.globalCompositeOperation = MIX[s.blend] ?? "source-over";
    ctx.drawImage(bent, x, y);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }
}
