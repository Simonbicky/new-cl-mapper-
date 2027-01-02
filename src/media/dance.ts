// The dancefloor as light. It looks for movement rather than for people, so it works for a whole crowd in a dark room,
// needs no download and keeps no pictures. Standing still fades away; dancing glows.
import { isAway } from "../store/db";
import { holdCamera, onWebcam, startWebcam, webcam } from "./webcam";

export const DW = 240, DH = 135;
/** One step. grey: this frame, 0–255. bg: what the room usually looks like. trail: the glow, 0–1. */
export function glowStep(grey: Float32Array, bg: Float32Array, trail: Float32Array, w: number, h: number) {
  let lift = 0;
  for (let i = 0; i < grey.length; i++) lift += grey[i] - bg[i];
  lift /= grey.length; // the lights changing moves every pixel together, and that isn't dancing
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    let d = Math.abs(grey[i] - bg[i] - lift) * 2, n = 2; // evened out with its neighbours, so camera speckle doesn't count
    if (x > 0) { d += Math.abs(grey[i - 1] - bg[i - 1] - lift); n++; } if (x < w - 1) { d += Math.abs(grey[i + 1] - bg[i + 1] - lift); n++; }
    if (y > 0) { d += Math.abs(grey[i - w] - bg[i - w] - lift); n++; } if (y < h - 1) { d += Math.abs(grey[i + w] - bg[i + w] - lift); n++; }
    const v = Math.min(1, Math.max(0, (d / n - 9) / 26));
    trail[i] = Math.max(v, trail[i] * 0.88);
  }
  for (let i = 0; i < grey.length; i++) bg[i] += (grey[i] - bg[i]) * 0.05;
}

let video: HTMLVideoElement | null = null, work: HTMLCanvasElement | null = null, out: HTMLCanvasElement | null = null, last = 0, warm = 0;
const grey = new Float32Array(DW * DH), bg = new Float32Array(DW * DH), trail = new Float32Array(DW * DH);

/** The glow as white on clear, or null while there's no camera. */
export function dancePicture(): HTMLCanvasElement | null {
  const cam = webcam();
  if (isAway() || cam.status !== "on" || !cam.stream) return null;
  if (!video) { video = Object.assign(document.createElement("video"), { muted: true, playsInline: true, autoplay: true }); video.setAttribute("playsinline", ""); }
  if (video.srcObject !== cam.stream) { video.srcObject = cam.stream; video.play().catch(() => {}); warm = 0; trail.fill(0); }
  const now = performance.now(), vw = video.videoWidth, vh = video.videoHeight;
  if (video.readyState < 2 || !vw) return null;
  if (now - last < 38) return out;
  last = now;
  work ??= Object.assign(document.createElement("canvas"), { width: DW, height: DH }); out ??= Object.assign(document.createElement("canvas"), { width: DW, height: DH });
  const wc = work.getContext("2d", { willReadFrequently: true }), oc = out.getContext("2d"); if (!wc || !oc) return null;
  const k = Math.max(DW / vw, DH / vh);
  wc.save(); if (cam.mirror) { wc.translate(DW, 0); wc.scale(-1, 1); }
  wc.drawImage(video, (DW - vw * k) / 2, (DH - vh * k) / 2, vw * k, vh * k); wc.restore();
  const px = wc.getImageData(0, 0, DW, DH).data;
  for (let i = 0; i < grey.length; i++) grey[i] = px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11;
  if (warm++ < 4) bg.set(grey); // cameras start dark and brighten
  glowStep(grey, bg, trail, DW, DH);
  const img = oc.createImageData(DW, DH);
  for (let i = 0; i < trail.length; i++) { img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255; img.data[i * 4 + 3] = trail[i] * 255; }
  oc.putImageData(img, 0, 0);
  return out;
}
/** Keep the camera on while a shape shows the dancefloor. */
export function holdDance() { const letGo = holdCamera(); if (webcam().status === "off") startWebcam(); return letGo; }
export { onWebcam };
