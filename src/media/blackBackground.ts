// Make the background of any photo or video pure black (black is invisible on a projection and in a
// Pepper's ghost pane), or cut a photo out with a see-through background.
//  - "person": the AI cut-out (same model as the live camera) keeps people and blacks out the rest.
//  - "dark":   for clips that are already nearly black (AI videos, Muse clips): anything darker than the
//              threshold becomes pure black, with a soft edge so outlines don't fizz.
import type { ImageSegmenter } from "@mediapipe/tasks-vision";
import { getMedia } from "../store/db";
import { maskAlpha, smoothMask } from "./ghostify";
import { loadSegmenter } from "./live";
import { pickMime } from "./photoGhostTimeline";

export type BgMethod = "person" | "dark";
export type BgOptions = { method: BgMethod; strength: number; transparent: boolean };

let imgSeg: ImageSegmenter | null = null, vidSeg: ImageSegmenter | null = null;

/** How much of a pixel to keep when blacking out near-black: 0 below the threshold, 1 well above it. */
export function darkKeep(r: number, g: number, b: number, threshold: number) {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const t = Math.min(1, Math.max(0, (y - threshold) / 22));
  return t * t * (3 - 2 * t);
}

/** In place: scale each pixel by how much to keep; background goes black (or see-through). */
export function applyKeep(px: Uint8ClampedArray, keep: (i: number, r: number, g: number, b: number) => number, transparent: boolean) {
  for (let p = 0, i = 0; p < px.length; p += 4, i++) {
    const k = keep(i, px[p], px[p + 1], px[p + 2]);
    if (transparent) px[p + 3] = Math.round(px[p + 3] * k);
    else { px[p] *= k; px[p + 1] *= k; px[p + 2] *= k; }
  }
}

const threshold = (strength: number) => 8 + strength * 70; // 0 → only true black, 1 → fairly dark greys

export class NoPersonFound extends Error {}

async function photo(blob: Blob, o: BgOptions, onProgress: (f: number) => void): Promise<Blob> {
  const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const k = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
  const W = Math.round(bmp.width * k), H = Math.round(bmp.height * k);
  const c = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(bmp, 0, 0, W, H);
  onProgress(0.3);
  const img = x.getImageData(0, 0, W, H);
  if (o.method === "person") {
    imgSeg ??= await loadSegmenter("IMAGE");
    const res = imgSeg.segment(c);
    const mask = res.confidenceMasks?.[0]?.getAsFloat32Array();
    res.close();
    if (!mask || !mask.some((m) => m > 0.6)) throw new NoPersonFound("Couldn't find a person in that — try \"Darken near-black\" instead.");
    applyKeep(img.data, (i) => maskAlpha(mask[i]), o.transparent);
  } else {
    const t = threshold(o.strength);
    applyKeep(img.data, (_i, r, g, b) => darkKeep(r, g, b, t), o.transparent);
  }
  x.putImageData(img, 0, 0);
  onProgress(1);
  return new Promise((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error("Couldn't save the picture."))), o.transparent ? "image/png" : "image/jpeg", 0.92));
}

async function video(blob: Blob, o: BgOptions, onProgress: (f: number) => void): Promise<Blob> {
  const url = URL.createObjectURL(blob);
  const v = Object.assign(document.createElement("video"), { src: url, muted: true, playsInline: true });
  v.setAttribute("playsinline", "");
  await new Promise<void>((res, rej) => { v.onloadedmetadata = () => res(); v.onerror = () => rej(new Error("Couldn't read that video.")); });
  const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
  const W = Math.round((v.videoWidth * k) / 2) * 2, H = Math.round((v.videoHeight * k) / 2) * 2;
  const out = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const oc = out.getContext("2d", { willReadFrequently: true })!;
  const mime = pickMime((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m));
  if (!mime) throw new Error("This browser can't record video.");
  if (o.method === "person") vidSeg ??= await loadSegmenter("VIDEO");
  const rec = new MediaRecorder(out.captureStream(30), { mimeType: mime, videoBitsPerSecond: 5_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise<void>((r) => (rec.onstop = () => r()));
  const dur = v.duration || 10, t = threshold(o.strength);
  let steady: Float32Array | null = null;
  const frame = () => {
    oc.drawImage(v, 0, 0, W, H);
    const img = oc.getImageData(0, 0, W, H);
    if (o.method === "person" && vidSeg) {
      const res = vidSeg.segmentForVideo(out, performance.now());
      const m = res.confidenceMasks?.[0]?.getAsFloat32Array();
      res.close();
      if (m) { if (!steady || steady.length !== m.length) steady = m.slice(); else smoothMask(steady, m, 0.6); }
      const s = steady;
      // the mask may come back at the model's own size: sample it to match the frame
      const mw = s ? Math.round(Math.sqrt((s.length * W) / H)) : 0, mh = s ? Math.round(s.length / mw) : 0;
      applyKeep(img.data, (i) => { if (!s) return 0; const x = i % W, y = (i / W) | 0; return maskAlpha(s[Math.min(mh - 1, ((y * mh) / H) | 0) * mw + Math.min(mw - 1, ((x * mw) / W) | 0)]); }, false);
    } else applyKeep(img.data, (_i, r, g, b) => darkKeep(r, g, b, t), false);
    oc.putImageData(img, 0, 0);
    onProgress(Math.min(1, v.currentTime / dur));
  };
  rec.start(250);
  await v.play();
  await new Promise<void>((resolve) => {
    const step = () => { frame(); if (v.ended || v.currentTime >= dur - 0.02) resolve(); else requestAnimationFrame(step); };
    v.onended = () => resolve();
    step();
  });
  frame();
  rec.stop();
  await stopped;
  URL.revokeObjectURL(url);
  return new Blob(chunks, { type: mime.split(";")[0] });
}

/** Makes a new library file from an existing one. */
export async function blackBackground(id: string, o: BgOptions, onProgress: (f: number) => void): Promise<File> {
  const m = await getMedia(id);
  if (!m) throw new Error("That file isn't in the library any more.");
  const out = m.kind === "image" ? await photo(m.blob, o, onProgress) : await video(m.blob, o, onProgress);
  const ext = out.type.includes("png") ? "png" : out.type.includes("jpeg") ? "jpg" : out.type.includes("mp4") ? "mp4" : "webm";
  return new File([out], `${m.name} (${o.transparent && m.kind === "image" ? "cut out" : "black bg"}).${ext}`, { type: out.type });
}
