// The whole Map on one canvas, so a projector in the 3D scene can throw it.
import type { Session } from "../../store/session";
import { beatAt } from "../fx/tempo";
import { drawWarped } from "../frames/glWarp";
import { paintSurface } from "../frames/surfaceCanvas";
import { surfaceGeo, surfaceOutline } from "../frames/warp";

const bent = document.createElement("canvas"), flat = document.createElement("canvas");
const MIX: Record<string, GlobalCompositeOperation> = { screen: "screen", multiply: "multiply", add: "lighter", "plus-lighter": "lighter" };
export function drawMap(ctx: CanvasRenderingContext2D, session: Session, x: number, y: number, W: number, H: number) {
  ctx.fillStyle = "#000"; ctx.fillRect(x, y, W, H);
  if (session.frames.blackout) return;
  W = Math.round(W); H = Math.round(H);
  if (bent.width !== W || bent.height !== H) { bent.width = W; bent.height = H; }
  const b = bent.getContext("2d")!, f = flat.getContext("2d")!, beat = beatAt(performance.now(), session.fx.bpm);
  for (const s of session.frames.surfaces) {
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
/** A line-up grid with a circle, for when there's nothing on the Map yet. */
export function drawGrid(ctx: CanvasRenderingContext2D, x: number, y: number, W: number, H: number) {
  ctx.fillStyle = "#1a2030"; ctx.fillRect(x, y, W, H); ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(x + (i * W) / 8, y); ctx.lineTo(x + (i * W) / 8, y + H); ctx.stroke(); }
  for (let i = 0; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(x, y + (i * H) / 6); ctx.lineTo(x + W, y + (i * H) / 6); ctx.stroke(); }
  ctx.strokeStyle = "#f5b04c"; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x + W / 2, y + H / 2, H * 0.4, 0, 7); ctx.stroke(); ctx.strokeRect(x + 3, y + 3, W - 6, H - 6);
  ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = `700 ${H / 11}px Inter, system-ui`; ctx.fillText("TOP", x + W / 2, y + H * 0.1 + H / 30);
}
