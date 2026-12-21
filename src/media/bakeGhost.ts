import { LOOKS } from "./ghostify";
import { pickMime } from "./photoGhostTimeline";

/** How solid a pixel of a figure on black is: near-black (and video noise) is see-through. */
export function lumaKey(r: number, g: number, b: number) {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const t = Math.min(1, Math.max(0, (y - 12) / 30));
  return t * t * (3 - 2 * t);
}

/** Play a video (e.g. from Gemini) through the ghost look once and record the result: black forced black, figure lifted and tinted, fades at both ends. */
export async function bakeGhost(file: File, look: keyof typeof LOOKS, onProgress: (f: number) => void): Promise<File> {
  const url = URL.createObjectURL(file);
  const v = Object.assign(document.createElement("video"), { src: url, muted: true, playsInline: true });
  v.setAttribute("playsinline", "");
  await new Promise<void>((res, rej) => { v.onloadedmetadata = () => res(); v.onerror = () => rej(new Error("Couldn't read that video.")); });
  const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
  const W = Math.round((v.videoWidth * k) / 2) * 2, H = Math.round((v.videoHeight * k) / 2) * 2;
  const out = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const oc = out.getContext("2d", { willReadFrequently: true })!;
  const mime = pickMime((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m));
  if (!mime) throw new Error("This browser can't record video.");
  const rec = new MediaRecorder(out.captureStream(30), { mimeType: mime, videoBitsPerSecond: 4_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise<void>((r) => (rec.onstop = () => r()));
  const L = LOOKS[look], [tr, tg, tb] = L.tint, dur = v.duration || 8;
  const frame = () => {
    oc.drawImage(v, 0, 0, W, H);
    const img = oc.getImageData(0, 0, W, H), px = img.data;
    const fade = Math.min(1, v.currentTime / 0.5, Math.max(0, dur - v.currentTime) / 0.5);
    for (let p = 0; p < px.length; p += 4) {
      const a = lumaKey(px[p], px[p + 1], px[p + 2]) * fade;
      if (a === 0) { px[p] = px[p + 1] = px[p + 2] = 0; continue; }
      const r = px[p] / 255, g = px[p + 1] / 255, b = px[p + 2] / 255, y = 0.299 * r + 0.587 * g + 0.114 * b;
      const up = (c: number) => 1 - (1 - (y + (c - y) * L.sat)) * (1 - L.lift * 0.6);
      px[p] = Math.min(255, up(r) * tr * a * 255); px[p + 1] = Math.min(255, up(g) * tg * a * 255); px[p + 2] = Math.min(255, up(b) * tb * a * 255);
    }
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
  const ext = mime.includes("mp4") ? "mp4" : "webm";
  return new File(chunks, `railway-ghost-${new Date().toISOString().slice(11, 19).replace(/:/g, "")}.${ext}`, { type: mime.split(";")[0] });
}
