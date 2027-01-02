// Finds who (and what) is standing in front of the backdrop in a photo, a video or the camera, so the preview can put
// the projection behind them. Nothing leaves the device.
import type { Pt } from "../store/session";

/** A cut-out: how solid each part is, 0–1, at the size it was worked out. */
export type Mask = { w: number; h: number; a: Float32Array };
export type Box = { x: number; y: number; w: number; h: number };
type Seg = { segment: (c: HTMLCanvasElement) => Mask };

/** The whole picture, then closer squares that overlap, so people far from the camera are found too. Shares of the picture. */
export function looks(w: number, h: number): Box[] {
  const s = Math.min(w, h) * 0.62, nx = Math.max(1, Math.ceil((w - s) / (s * 0.5)) + 1), ny = Math.max(1, Math.ceil((h - s) / (s * 0.5)) + 1), out: Box[] = [{ x: 0, y: 0, w: 1, h: 1 }];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) out.push({ x: nx > 1 ? ((w - s) * (i / (nx - 1))) / w : 0, y: ny > 1 ? ((h - s) * (j / (ny - 1))) / h : 0, w: s / w, h: s / h });
  return out;
}
/** Faint guesses go and sure ones are solid, with a soft edge between. */
export const firm = (v: number) => { const t = Math.min(1, Math.max(0, (v - 0.35) / 0.35)); return t * t * (3 - 2 * t); };
/** Put a closer look into the whole mask, keeping the surer answer. */
export function merge(into: Mask, part: Mask, at: Box) {
  const x0 = Math.round(at.x * into.w), y0 = Math.round(at.y * into.h), w = Math.round(at.w * into.w), h = Math.round(at.h * into.h);
  for (let y = 0; y < h && y0 + y < into.h; y++) { const v = Math.min(part.h - 1, ((y * part.h) / h) | 0) * part.w; for (let x = 0; x < w && x0 + x < into.w; x++) { const k = part.a[v + Math.min(part.w - 1, ((x * part.w) / w) | 0)], i = (y0 + y) * into.w + x0 + x; if (k > into.a[i]) into.a[i] = k; } }
}
/** Where a tap on the stage falls in the picture behind it (0–1 of the picture), or null if it missed. W, H: the stage. */
export function tapIn(p: Pt, W: number, H: number, pw: number, ph: number, fit: "fit" | "fill", mirror = false): Pt | null {
  const k = fit === "fit" ? Math.min(W / pw, H / ph) : Math.max(W / pw, H / ph), x = (p.x * W - (W - pw * k) / 2) / (pw * k), y = (p.y * H - (H - ph * k) / 2) / (ph * k);
  return x < 0 || x > 1 || y < 0 || y > 1 ? null : { x: mirror ? 1 - x : x, y };
}

const model = (f: string) => `${import.meta.env.BASE_URL}models/${f}`;
let people: Promise<Seg> | null = null, touch: Promise<(c: HTMLCanvasElement, p: Pt) => Mask> | null = null;
/** Everything but the background: hair, skin, clothes and what they're holding. */
function findPeople(): Promise<Seg> {
  return (people ??= (async () => {
    const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision"), files = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm");
    const make = (delegate: "GPU" | "CPU") => ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: model("people.tflite"), delegate }, runningMode: "IMAGE", outputConfidenceMasks: true, outputCategoryMask: false });
    const s = await make("GPU").catch(() => make("CPU"));
    return { segment: (c: HTMLCanvasElement) => { const r = s.segment(c), m = r.confidenceMasks![0], a = m.getAsFloat32Array().map((v) => 1 - v); const out = { w: m.width, h: m.height, a }; r.close(); return out; } };
  })().catch((e) => { people = null; throw e; }));
}
/** Cuts out whatever was tapped. Google's older library: the new one no longer takes this model. */
function findTouched() {
  return (touch ??= (async () => {
    const { FilesetResolver, InteractiveSegmenter } = await import("mediapipe-tap"), files = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
    const s = await InteractiveSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: model("tap_to_cut.tflite"), delegate: "CPU" }, outputConfidenceMasks: true, outputCategoryMask: false });
    return (c: HTMLCanvasElement, p: Pt): Mask => { const r = s.segment(c, { keypoint: { x: p.x, y: p.y } }), m = r.confidenceMasks!.at(-1)!, out = { w: m.width, h: m.height, a: m.getAsFloat32Array().slice() }; r.close(); return out; };
  })().catch((e) => { touch = null; throw e; }));
}

type Source = HTMLVideoElement | HTMLImageElement;
export const sizeOf = (s: Source) => ("videoWidth" in s ? { w: s.videoWidth, h: s.videoHeight } : { w: s.naturalWidth, h: s.naturalHeight });
function cut(s: Source, at: Box, max: number): HTMLCanvasElement {
  const { w, h } = sizeOf(s), k = Math.min(1, max / Math.max(w * at.w, h * at.h)), c = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w * at.w * k)), height: Math.max(1, Math.round(h * at.h * k)) });
  c.getContext("2d")!.drawImage(s, at.x * w, at.y * h, at.w * w, at.h * h, 0, 0, c.width, c.height); return c;
}
const breathe = () => new Promise((r) => setTimeout(r, 0)); // so the app keeps answering while it works
const maskSize = (w: number, h: number, long: number) => { const k = Math.min(1, long / Math.max(w, h)); return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }; };

/** People in a still picture. Takes a few seconds, so say how far along it is. */
export async function peopleIn(s: Source, onProgress: (f: number) => void, stop: () => boolean): Promise<Mask | null> {
  const { w, h } = sizeOf(s), m = maskSize(w, h, 1280), all: Mask = { ...m, a: new Float32Array(m.w * m.h) }, seg = await findPeople(), list = looks(w, h);
  for (let i = 0; i < list.length; i++) { if (stop()) return null; merge(all, seg.segment(cut(s, list[i], 512)), list[i]); onProgress((i + 1) / list.length); await breathe(); }
  return all;
}
/** The things someone has tapped, all together. */
export async function touchedIn(s: Source, taps: Pt[]): Promise<Mask | null> {
  if (!taps.length) return null;
  const { w, h } = sizeOf(s), m = maskSize(w, h, 1280), all: Mask = { ...m, a: new Float32Array(m.w * m.h) }, find = await findTouched(), pic = cut(s, { x: 0, y: 0, w: 1, h: 1 }, 1024);
  for (const p of taps) { merge(all, find(pic, p), { x: 0, y: 0, w: 1, h: 1 }); await breathe(); }
  return all;
}
/** People in something moving. Each call takes one look, a different part each time, so it keeps up; the last few looks are put together. */
export async function follower() {
  const seg = await findPeople(); let n = 0; const seen = new Map<number, Mask>();
  return (s: Source): Mask => {
    const { w, h } = sizeOf(s), wide = Math.min(w, h), list: Box[] = [{ x: 0, y: 0, w: 1, h: 1 }, ...(w > h * 1.15 ? [0, 0.5, 1].map((f) => ({ x: ((w - wide) * f) / w, y: 0, w: wide / w, h: 1 })) : [])], i = n++ % list.length;
    seen.set(i, seg.segment(cut(s, list[i], 320)));
    const m = maskSize(w, h, 480), all: Mask = { ...m, a: new Float32Array(m.w * m.h) }; list.forEach((b, j) => { const k = seen.get(j); if (k) merge(all, k, b); }); return all;
  };
}
/** The mask as a picture to cut with. */
export function stencil(masks: (Mask | null)[], into: HTMLCanvasElement) {
  const ms = masks.filter((m): m is Mask => !!m), first = ms[0]; if (!first) { into.width = into.height = 1; return; }
  const all: Mask = { w: first.w, h: first.h, a: first.a.slice() }; for (const m of ms.slice(1)) merge(all, m, { x: 0, y: 0, w: 1, h: 1 });
  into.width = all.w; into.height = all.h; const c = into.getContext("2d")!, d = c.createImageData(all.w, all.h); for (let i = 0; i < all.a.length; i++) d.data[i * 4 + 3] = Math.round(firm(all.a[i]) * 255); c.putImageData(d, 0, 0);
}
