import { cameraMessage, openCamera } from "./webcam";
import type { ImageSegmenter } from "@mediapipe/tasks-vision";
import { cropFor, easeBox, ghostify, LOOKS, personBox, smoothMask, type Box, type GhostLook } from "./ghostify";

export const LIVE_ID = "live";
export type LiveSettings = { facing: "user" | "environment"; look: keyof typeof LOOKS; mirror: boolean; autoFrame: boolean };
type Status = "off" | "starting" | "on" | "error";

const KEY = "tfdemo-live";
const loadSettings = (): LiveSettings => { try { return { facing: "user", look: "cold", mirror: true, autoFrame: true, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { facing: "user", look: "cold", mirror: true, autoFrame: true }; } };

// One shared live feed: every frame, surface or 3D screen showing "Live camera" copies from this canvas.
export const live = {
  canvas: document.createElement("canvas"),
  status: "off" as Status,
  message: "",
  settings: loadSettings(),
};
const listeners = new Set<() => void>();
export const onLive = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const emit = (status: Status, message = "") => { live.status = status; live.message = message; listeners.forEach((f) => f()); };

let users = 0, stopTimer = 0, raf = 0;
let stream: MediaStream | null = null;
let seg: ImageSegmenter | null = null;
const video = Object.assign(document.createElement("video"), { muted: true, playsInline: true, autoplay: true });
video.setAttribute("playsinline", "");
const work = document.createElement("canvas");
const W = 288; // processing width: small enough for a phone to keep up
const OUT = { w: 240, h: 360 }; // auto-framed output: 2:3 portrait, the shape of a 6×4 frame
let crop: Box | null = null;
let steady: Float32Array | null = null; // running average of the mask
let lastSeen = 0;

export async function loadSegmenter(mode: "VIDEO" | "IMAGE" = "VIDEO"): Promise<ImageSegmenter> {
  const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm");
  const opts = (delegate: "GPU" | "CPU") => ({
    baseOptions: { modelAssetPath: `${import.meta.env.BASE_URL}models/selfie_segmenter.tflite`, delegate },
    runningMode: mode, outputConfidenceMasks: true, outputCategoryMask: false,
  });
  try { return await ImageSegmenter.createFromOptions(files, opts("GPU")); }
  catch { return ImageSegmenter.createFromOptions(files, opts("CPU")); } // older phones without WebGL2 compute
}

export async function startLive() {
  if (live.status === "on" || live.status === "starting") return;
  emit("starting", "Starting camera…");
  let stage: "camera" | "model" = "camera";
  try {
    stream = (await openCamera({ facing: live.settings.facing, size: { width: { ideal: 640 }, height: { ideal: 480 } } })).stream;
    video.srcObject = stream;
    await video.play();
    stage = "model";
    emit("starting", "Loading the cut-out model…");
    seg ??= await loadSegmenter();
    emit("on");
    loop();
  } catch (e) {
    stop();
    const name = e instanceof DOMException ? e.name : "";
    emit("error", stage === "camera" ? cameraMessage(name) : "The camera works, but the part that cuts you out didn't load. Check the internet (it downloads the first time), then tap to retry.");
  }
}

function stop() {
  cancelAnimationFrame(raf);
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  if (live.status !== "error") emit("off");
}

let last = 0;
function loop() {
  raf = requestAnimationFrame(loop);
  const now = performance.now();
  if (now - last < 40 || video.readyState < 2 || !seg) return; // ~25 fps is plenty for a ghost
  last = now;
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return;
  const H = Math.round((W * vh) / vw);
  if (work.width !== W || work.height !== H) { work.width = W; work.height = H; }
  const ow = live.settings.autoFrame ? OUT.w : W, oh = live.settings.autoFrame ? OUT.h : H;
  if (live.canvas.width !== ow || live.canvas.height !== oh) { live.canvas.width = ow; live.canvas.height = oh; }
  const wc = work.getContext("2d", { willReadFrequently: true })!;
  wc.save();
  if (live.settings.mirror) { wc.translate(W, 0); wc.scale(-1, 1); }
  wc.drawImage(video, 0, 0, W, H);
  wc.restore();
  const res = seg.segmentForVideo(work, now);
  const raw = res.confidenceMasks?.[0]?.getAsFloat32Array();
  if (raw && raw.length === W * H) {
    if (!steady || steady.length !== raw.length) steady = raw.slice();
    else smoothMask(steady, raw, 0.55); // blend frames: edges stop flickering, movement still follows
    const mask = steady;
    const img = wc.getImageData(0, 0, W, H);
    ghostify(img.data, mask, LOOKS[live.settings.look] as GhostLook);
    wc.putImageData(img, 0, 0);
    // follow the person smoothly so they fill the frame
    let src: Box = { x: 0, y: 0, w: W, h: H };
    if (live.settings.autoFrame) {
      const box = personBox(mask, W, H);
      if (box && box.h > H * 0.15) lastSeen = now;
      // keep the last framing for a moment if the person is briefly lost, rather than jumping
      const want = box && box.h > H * 0.15 ? cropFor(box, W, H, OUT.w / OUT.h) : crop && now - lastSeen < 1500 ? crop : cropFor({ x: W * 0.3, y: 0, w: W * 0.4, h: H }, W, H, OUT.w / OUT.h);
      crop = crop ? easeBox(crop, want, 0.08) : want;
      src = crop;
    }
    const oc = live.canvas.getContext("2d")!;
    oc.globalCompositeOperation = "source-over";
    oc.filter = "none";
    oc.fillStyle = "#000"; oc.fillRect(0, 0, ow, oh);
    oc.drawImage(work, src.x, src.y, src.w, src.h, 0, 0, ow, oh);
    if ("filter" in oc) { oc.globalCompositeOperation = "lighter"; oc.globalAlpha = 0.35; oc.filter = "blur(6px)"; oc.drawImage(work, src.x, src.y, src.w, src.h, 0, 0, ow, oh); oc.globalAlpha = 1; oc.filter = "none"; oc.globalCompositeOperation = "source-over"; }
  }
  res.close();
}

/** A view wants the live feed; it starts when the first one asks (after a tap on iPhone) and stops when the last leaves. */
export function acquireLive() { users++; clearTimeout(stopTimer); }
export function releaseLive() { users = Math.max(0, users - 1); if (!users) stopTimer = window.setTimeout(stop, 1500); }

export function setLiveSettings(p: Partial<LiveSettings>) {
  const camChanged = p.facing && p.facing !== live.settings.facing;
  live.settings = { ...live.settings, ...p };
  localStorage.setItem(KEY, JSON.stringify(live.settings));
  listeners.forEach((f) => f());
  if (camChanged && live.status === "on") { stop(); startLive(); }
}
