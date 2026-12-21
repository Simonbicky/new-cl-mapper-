import type { ImageSegmenter } from "@mediapipe/tasks-vision";
import { cropFor, ghostify, LOOKS, personBox } from "./ghostify";
import { loadSegmenter } from "./live";
import { DURATION, ghostTimeline, pickMime } from "./photoGhostTimeline";

let seg: ImageSegmenter | null = null;
const OUT = { w: 720, h: 1080 }; // 2:3 portrait, the shape of a 6×4 frame
export class NoPerson extends Error {}

/** Photo → AI cut-out → pale ghost → an 8-second animated clip (appear, float, flicker, drift away as smoke). */
export async function makePhotoGhost(file: File, look: keyof typeof LOOKS, onProgress: (f: number, label: string) => void): Promise<File> {
  onProgress(0, "Finding the person…");
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 720 / Math.max(bmp.width, bmp.height));
  const W = Math.round(bmp.width * k), H = Math.round(bmp.height * k);
  const work = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const wc = work.getContext("2d", { willReadFrequently: true })!;
  wc.drawImage(bmp, 0, 0, W, H);
  seg ??= await loadSegmenter("IMAGE");
  const res = seg.segment(work);
  const mask = res.confidenceMasks?.[0]?.getAsFloat32Array();
  res.close();
  const box = mask && personBox(mask, W, H);
  if (!mask || !box || box.h < H * 0.15) throw new NoPerson("Couldn't find a person in that photo — try one with someone clearly in it.");
  const img = wc.getImageData(0, 0, W, H);
  ghostify(img.data, mask, LOOKS[look]);
  wc.putImageData(img, 0, 0);
  const c = cropFor(box, W, H, OUT.w / OUT.h);

  // the ghost itself, at output size
  const ghost = Object.assign(document.createElement("canvas"), { width: OUT.w, height: OUT.h });
  const gc = ghost.getContext("2d", { willReadFrequently: true })!;
  gc.drawImage(work, c.x, c.y, c.w, c.h, 0, 0, OUT.w, OUT.h);
  if (box.y + box.h > H * 0.95) { // the photo cuts the body off: dissolve it instead of a hard edge
    const g = gc.createLinearGradient(0, OUT.h * 0.72, 0, OUT.h * 0.98);
    g.addColorStop(0, "#fff"); g.addColorStop(1, "transparent");
    gc.globalCompositeOperation = "destination-in"; gc.fillStyle = g; gc.fillRect(0, 0, OUT.w, OUT.h);
    gc.globalCompositeOperation = "source-over";
  }
  // smoke particles start on the ghost's own bright pixels
  const gd = gc.getImageData(0, 0, OUT.w, OUT.h).data, parts: { x: number; y: number; c: string; s: number; v: number }[] = [];
  for (let n = 0; n < 6000 && parts.length < 700; n++) {
    const x = Math.floor(Math.random() * OUT.w), y = Math.floor(Math.random() * OUT.h), p = (y * OUT.w + x) * 4;
    if (gd[p] + gd[p + 1] + gd[p + 2] > 120) parts.push({ x, y, c: `rgb(${gd[p]},${gd[p + 1]},${gd[p + 2]})`, s: 1.5 + Math.random() * 3, v: 0.4 + Math.random() });
  }

  // record it in real time from a canvas
  const out = Object.assign(document.createElement("canvas"), { width: OUT.w, height: OUT.h });
  const oc = out.getContext("2d")!;
  const mime = pickMime((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m));
  if (!mime) throw new Error("This browser can't record video.");
  const rec = new MediaRecorder(out.captureStream(30), { mimeType: mime, videoBitsPerSecond: 4_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<void>((r) => (rec.onstop = () => r()));
  const glow = "filter" in oc;
  const draw = (t: number) => {
    const tl = ghostTimeline(t);
    oc.globalCompositeOperation = "source-over"; oc.globalAlpha = 1; oc.filter = "none";
    oc.fillStyle = "#000"; oc.fillRect(0, 0, OUT.w, OUT.h);
    const dh = OUT.h * tl.sy, y = OUT.h - dh + tl.dy * OUT.h; // breathe from the feet up
    oc.globalAlpha = tl.alpha; oc.drawImage(ghost, 0, y, OUT.w, dh);
    if (glow) { oc.globalCompositeOperation = "lighter"; oc.globalAlpha = tl.alpha * 0.35; oc.filter = "blur(10px)"; oc.drawImage(ghost, 0, y, OUT.w, dh); oc.filter = "none"; }
    // mist: gathers in at the start, drifts up and away at the end
    const gather = 1 - Math.min(1, t / 1.4), spread = Math.max(gather, tl.dissolve);
    if (spread > 0) {
      oc.globalCompositeOperation = "lighter";
      for (const p of parts) {
        const lift = spread * OUT.h * 0.35 * p.v, sway = Math.sin(t * 2 + p.y * 0.05) * 30 * spread;
        oc.globalAlpha = Math.min(1, spread * 2) * (1 - spread) * 0.9;
        oc.fillStyle = p.c;
        oc.beginPath(); oc.arc(p.x + sway, p.y - lift, p.s * (1 + spread), 0, 7); oc.fill();
      }
    }
  };
  draw(0);
  rec.start(250);
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const step = () => {
      const t = (performance.now() - t0) / 1000;
      draw(Math.min(t, DURATION));
      onProgress(Math.min(1, t / DURATION), "Making your ghost…");
      if (t >= DURATION + 0.15) resolve(); else requestAnimationFrame(step);
    };
    step();
  });
  rec.stop();
  await done;
  const ext = mime.includes("mp4") ? "mp4" : "webm";
  const name = `photo-ghost-${new Date().toISOString().slice(11, 19).replace(/:/g, "")}.${ext}`;
  return new File(chunks, name, { type: mime.split(";")[0] });
}
