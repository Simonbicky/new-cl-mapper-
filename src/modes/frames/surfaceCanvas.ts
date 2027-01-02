// Draws a whole surface (shape, windows, colours, media, effects, masks) into a flat 2D canvas.
// WarpSurface then bends it onto the shape's outline.
import type { Content, ShapeId, Surface } from "../../store/session";
import { clipEl, paint } from "../fx/paint";
import { bloom } from "../fx/shaderFx";
import { setFace } from "../fx/boxFx";
import { paintGoogly } from "../fx/googly";
import { cardDown, paintCard, paintLook } from "../fx/bandLooks";
import { CARDS } from "../../live/night";
import { dress, groupPlace, orderOf, tempoNow } from "../../live/band";
import { safeFlash } from "../fx/effects";
import { gentle, isQuiet, sensoryOn } from "../../live/sensory";
import { paintQuiet, setTouchPlace } from "../fx/calmFx";
import { paintPads } from "../../live/pads";
import { defaultColour } from "./Content";
import { surfaceContent } from "./layouts";
import { coverSize, enter, leave, placeOf } from "./place";
import { maskImage } from "./masks";
import { polys } from "./shapes";
import type { Pt } from "../../store/session";

type Ctx = CanvasRenderingContext2D;
const layer = document.createElement("canvas");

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

/** A plain colour, or someone's own picture, is left exactly as it is. */
const FLAT = new Set(["wash", "media", "breathe", "pulse", "strobe", "chase", "rainbow", "static", "checker", "stripes", "facet", "hollow", "blocks", "dance", "drift", "clouds", "oil", "bubbletube", "touch", "koi", "band", "words"]);
/** From the whole picture to the picture being painted, in its pixels. */
let fromStage: ((p: Pt) => Pt | null) | null = null;
function drawContent(ctx: Ctx, owner: string, c: Content, shape: ShapeId | "frame", x: number, y: number, w: number, h: number, beat: number, index: number, level: number, bands: number[], editing: boolean, outline?: Pt[]) {
  ctx.save();
  ctx.translate(x, y);
  shapePath(ctx, shape, w, h, outline);
  ctx.clip("evenodd");
  if (c.kind === "colour") { ctx.fillStyle = colourFill(ctx, c.colour ?? defaultColour(), w, h); ctx.fillRect(0, 0, w, h); }
  else if (c.kind === "effects" && c.effects?.length) {
    // effects mix with each other on their own layer, not with the mount colour behind the window
    const { a: kx, d: ky } = ctx.getTransform(), lw = Math.max(1, Math.round(w * kx)), lh = Math.max(1, Math.round(h * ky)), l = layer.getContext("2d")!;
    if (layer.width !== lw || layer.height !== lh) { layer.width = lw; layer.height = lh; } else { l.setTransform(1, 0, 0, 1, 0, 0); l.clearRect(0, 0, lw, lh); }
    l.setTransform(lw / w, 0, 0, lh / h, 0, 0);
    const pl = c.place && placeOf(c), size = pl ? coverSize(w, h, pl.turn) : { w, h };
    const at = fromStage; setTouchPlace(at && ((q) => { const r = at(q), k = r && { x: r.x - x, y: r.y - y }; return k && pl ? leave(pl, w, h, size, k) : k; }));
    if (!c.effects.some((e) => e.id === "words")) cardDown(owner);
    c.effects.map((e) => safeFlash(gentle(e), tempoNow())).forEach((e, i) => e.id === "band" ? paintLook(l, { x: 0, y: 0, w, h }, owner, e, beat) : e.id === "words" ? paintCard(l, { x: 0, y: 0, w, h }, owner, e.card ?? CARDS[0], beat) : paint(l, { points: outline ?? polys(shape)[0] }, dress(e, i), beat, index, w, h, level, bands));
    if (pl) { enter(ctx, pl, w, h); ctx.translate(-size.w / 2, -size.h / 2); }
    ctx.drawImage(layer, 0, 0, size.w, size.h);
    if (c.effects.some((e) => !FLAT.has(gentle(e).id))) bloom(ctx, layer, size.w, size.h, c.effects.some((e) => e.id === "text") || sensoryOn() ? 0.5 : 1);
  }
  else if (c.kind === "media" && c.mediaId) {
    const el = clipEl(owner, c.mediaId, c.clip);
    const iw = !el ? 0 : "videoWidth" in el ? el.videoWidth : "naturalWidth" in el ? el.naturalWidth : el.width;
    const ih = !el ? 0 : "videoHeight" in el ? el.videoHeight : "naturalHeight" in el ? el.naturalHeight : el.height;
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
    if (el && iw && ih) {
      const fit = c.fit ?? "fill", p = placeOf(c);
      enter(ctx, p, w, h);
      const r = coverSize(w, h, p.turn), b = coverSize(iw, ih, p.turn); // the room to cover, and the room the turned picture takes
      if (fit === "stretch") ctx.drawImage(el, -r.w / 2, -r.h / 2, r.w, r.h);
      else { const k = fit === "fill" ? Math.max(r.w / iw, r.h / ih) : Math.min(w / b.w, h / b.h); ctx.drawImage(el, (-iw * k) / 2, (-ih * k) / 2, iw * k, ih * k); }
    }
  } else if (c.kind === "media" && editing) { ctx.fillStyle = "#14161c"; ctx.fillRect(0, 0, w, h); }
  ctx.restore();
}

const maskImgs = new Map<string, HTMLImageElement>();
function maskImg(url: string): HTMLImageElement | null {
  const src = url.slice(5, -2); // strip url(" … ")
  let im = maskImgs.get(src);
  if (!im) { im = new Image(); im.src = src; maskImgs.set(src, im); if (maskImgs.size > 40) maskImgs.delete(maskImgs.keys().next().value!); }
  return im.complete && im.naturalWidth ? im : null;
}

// The mask picture loads in the background. While a new one loads (e.g. mid-drag) the last one stays, so nothing masked flashes up.
const lastMask = new Map<string, HTMLImageElement>();
const waiting = new Set<string>();
function maskFor(s: Surface, w: number, h: number): HTMLImageElement | null {
  const r = (v: number) => Math.max(8, Math.round(v / 8) * 8); // stretched to fit, so near sizes can share
  const url = maskImage(s, r(w), r(h));
  if (!url) { lastMask.delete(s.id); waiting.delete(s.id); return null; }
  const im = maskImg(url);
  if (im) { lastMask.set(s.id, im); waiting.delete(s.id); } else waiting.add(s.id);
  return im ?? lastMask.get(s.id) ?? null;
}
export const maskReady = (s: Surface) => !waiting.has(s.id);

export function paintSurface(ctx: Ctx, s: Surface, w: number, h: number, beat: number, level: number, bands: number[], test: boolean, editing: boolean, toBox: ((p: Pt) => Pt | null) | null = null) {
  fromStage = toBox && ((p) => { const q = toBox(p); return q && { x: q.x * w, y: q.y * h }; });
  setFace(s.face);
  ctx.clearRect(0, 0, w, h);
  if (test) {
    ctx.fillStyle = "#111"; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5;
    for (let i = 0; i <= 8; i++) { ctx.beginPath(); ctx.moveTo((i / 8) * w, 0); ctx.lineTo((i / 8) * w, h); ctx.moveTo(0, (i / 8) * h); ctx.lineTo(w, (i / 8) * h); ctx.stroke(); }
    ctx.fillStyle = "#fff"; ctx.font = `700 ${Math.max(14, h / 10)}px system-ui`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(s.name, w / 2, h / 2);
  } else if (s.cells) {
    if (s.mat !== "none") { ctx.save(); shapePath(ctx, s.kind, w, h, s.outline); ctx.clip("evenodd"); ctx.fillStyle = s.mat ?? "#111"; ctx.fillRect(0, 0, w, h); ctx.restore(); }
    s.cells.forEach((c, i) => drawContent(ctx, c.id, c.content, c.shape, c.x * w, c.y * h, c.w * w, c.h * h, beat, i, level, bands, editing));
  } else if (s.kind === "frame") {
    const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#3b2f25"); g.addColorStop(1, "#1c1611");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    drawContent(ctx, s.id, surfaceContent(s), "rect", w * 0.06, h * 0.06, w * 0.88, h * 0.88, beat, orderOf(s.id), level, bands, editing);
    ctx.globalCompositeOperation = "destination-over"; ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = "source-over";
  } else {
    drawContent(ctx, s.id, surfaceContent(s), s.kind, 0, 0, w, h, beat, orderOf(s.id), level, bands, editing, s.outline);
    // solid black behind the content, inside the shape only
    ctx.save(); shapePath(ctx, s.kind, w, h, s.outline); ctx.globalCompositeOperation = "destination-over"; ctx.fillStyle = "#000"; ctx.fill("evenodd"); ctx.restore();
  }
  if (s.googly && !test && !sensoryOn()) paintGoogly(ctx, w, h, s.id, s.outline ? "rect" : s.kind, beat, level);
  if (!test) {
    const g = groupPlace(s.id, { x: 0, y: 0, w, h }); ctx.save(); ctx.translate(g.x, g.y); paintPads(ctx, g.w, g.h); ctx.restore(); // over all the backdrops as one
    if (isQuiet()) paintQuiet(ctx, w, h);
  }
  const im = maskFor(s, w, h);
  if (im) { ctx.globalCompositeOperation = "destination-in"; ctx.drawImage(im, 0, 0, w, h); ctx.globalCompositeOperation = "source-over"; }
}
