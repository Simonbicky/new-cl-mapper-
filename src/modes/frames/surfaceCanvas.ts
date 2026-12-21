// Draws a whole surface (shape, windows, colours, media, effects, masks) into a flat 2D canvas.
// Used for mesh-warped shapes, whose picture is then bent by WebGL.
import type { Content, ShapeId, Surface } from "../../store/session";
import { mediaEl, paint } from "../fx/paint";
import { defaultColour } from "./Content";
import { surfaceContent } from "./layouts";
import { maskImage } from "./masks";
import { outerPolys, polys } from "./shapes";
import type { Pt } from "../../store/session";

type Ctx = CanvasRenderingContext2D;

function shapePath(ctx: Ctx, shape: string, w: number, h: number, outline?: Pt[]) {
  ctx.beginPath();
  for (const r of outline ? [outline] : polys(shape)) r.forEach((p, i) => (i ? ctx.lineTo(p.x * w, p.y * h) : ctx.moveTo(p.x * w, p.y * h)));
  ctx.closePath();
}

function colourFill(ctx: Ctx, c: NonNullable<Content["colour"]>, w: number, h: number) {
  if (c.style === "solid") return c.a;
  if (c.style === "radial") {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2);
    g.addColorStop(0, c.a); g.addColorStop(1, c.b); return g;
  }
  // CSS angles: 0° points up, 90° right; the gradient line spans the box's projection on that direction
  const a = (c.angle * Math.PI) / 180, dx = Math.sin(a), dy = -Math.cos(a), L = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
  const g = ctx.createLinearGradient(w / 2 - dx * L, h / 2 - dy * L, w / 2 + dx * L, h / 2 + dy * L);
  g.addColorStop(0, c.a); g.addColorStop(1, c.b); return g;
}

function drawContent(ctx: Ctx, c: Content, shape: ShapeId | "frame", x: number, y: number, w: number, h: number, beat: number, index: number, level: number, bands: number[], outline?: Pt[]) {
  ctx.save();
  ctx.translate(x, y);
  shapePath(ctx, shape, w, h, outline);
  ctx.clip("evenodd");
  if (c.kind === "colour") { ctx.fillStyle = colourFill(ctx, c.colour ?? defaultColour(), w, h); ctx.fillRect(0, 0, w, h); }
  else if (c.kind === "effects") { for (const e of c.effects ?? []) paint(ctx, { points: outline ?? polys(shape)[0] }, e, beat, index, w, h, level, bands); ctx.globalCompositeOperation = "source-over"; }
  else if (c.kind === "media" && c.mediaId) {
    const el = mediaEl(c.mediaId);
    const iw = !el ? 0 : "videoWidth" in el ? el.videoWidth : "naturalWidth" in el ? el.naturalWidth : el.width;
    const ih = !el ? 0 : "videoHeight" in el ? el.videoHeight : "naturalHeight" in el ? el.naturalHeight : el.height;
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
    if (el && iw && ih) {
      const fit = c.fit ?? "fill";
      if (fit === "stretch") ctx.drawImage(el, 0, 0, w, h);
      else { const k = fit === "fill" ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih); ctx.drawImage(el, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k); }
    }
  } else if (c.kind === "media") { ctx.fillStyle = "#14161c"; ctx.fillRect(0, 0, w, h); }
  ctx.restore();
}

const maskImgs = new Map<string, HTMLImageElement>();
function maskImg(url: string): HTMLImageElement | null {
  const src = url.slice(5, -2); // strip url(" … ")
  let im = maskImgs.get(src);
  if (!im) { im = new Image(); im.src = src; maskImgs.set(src, im); if (maskImgs.size > 40) maskImgs.delete(maskImgs.keys().next().value!); }
  return im.complete && im.naturalWidth ? im : null;
}

export function paintSurface(ctx: Ctx, s: Surface, w: number, h: number, beat: number, level: number, bands: number[], test: boolean) {
  ctx.clearRect(0, 0, w, h);
  if (test) {
    ctx.fillStyle = "#111"; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5;
    for (let i = 0; i <= 8; i++) { ctx.beginPath(); ctx.moveTo((i / 8) * w, 0); ctx.lineTo((i / 8) * w, h); ctx.moveTo(0, (i / 8) * h); ctx.lineTo(w, (i / 8) * h); ctx.stroke(); }
    ctx.fillStyle = "#fff"; ctx.font = `700 ${Math.max(14, h / 10)}px system-ui`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(s.name, w / 2, h / 2);
  } else if (s.cells) {
    if (s.mat !== "none") { ctx.save(); shapePath(ctx, s.kind, w, h, s.outline); ctx.clip("evenodd"); ctx.fillStyle = s.mat ?? "#111"; ctx.fillRect(0, 0, w, h); ctx.restore(); }
    s.cells.forEach((c, i) => drawContent(ctx, c.content, c.shape, c.x * w, c.y * h, c.w * w, c.h * h, beat, i, level, bands));
  } else if (s.kind === "frame") {
    const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#3b2f25"); g.addColorStop(1, "#1c1611");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    drawContent(ctx, surfaceContent(s), "rect", w * 0.06, h * 0.06, w * 0.88, h * 0.88, beat, 0, level, bands);
  } else drawContent(ctx, surfaceContent(s), s.kind, 0, 0, w, h, beat, 0, level, bands, s.outline);
  void outerPolys;
  const m = maskImage(s, w, h);
  if (m) { const im = maskImg(m); if (im) { ctx.globalCompositeOperation = "destination-in"; ctx.drawImage(im, 0, 0, w, h); ctx.globalCompositeOperation = "source-over"; } }
}
