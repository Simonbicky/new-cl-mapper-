// A mapped shape's picture. It is painted flat (surfaceCanvas), then bent onto the shape's outline (glWarp).
import { useEffect, useRef } from "react";
import type { Sensory, Surface } from "../../store/session";
import { acquireLive, live as liveCam, LIVE_ID, releaseLive, startLive } from "../../media/live";
import { micBands, micLevel, micOn } from "../fx/audio";
import { isAway } from "../../store/db";
import { clipEl } from "../fx/paint";
import { beatAt } from "../fx/tempo";
import { band, breakLeft, KIT, lookFilter } from "../../live/band";
import { isQuiet, isSlow, sensoryOn } from "../../live/sensory";
import { padsBusy } from "../../live/pads";
import { holdDance } from "../../media/dance";
import { apply, homography } from "./homography";
import { surfaceContent } from "./layouts";
import { drawWarped } from "./glWarp";
import { maskReady, paintSurface } from "./surfaceCanvas";
import { boundsOf, surfaceGeo, surfaceOutline } from "./warp";

// read the mic once per frame, however many shapes are animating
let audio = { at: -1, level: 1, bands: [] as number[] };
function frameAudio(now: number) {
  if (now - audio.at > 8) audio = { at: now, level: micLevel(), bands: micOn() ? micBands(16) : [] };
  return audio;
}

export const contentsOf = (s: Surface) => (s.cells ? s.cells.map((c) => c.content) : [surfaceContent(s)]);
export const showsLive = (s: Surface) => contentsOf(s).some((c) => c.kind === "media" && c.mediaId === LIVE_ID);

const hasFx = (s: Surface, id: string) => contentsOf(s).some((c) => c.kind === "effects" && c.effects?.some((e) => e.id === id));

/** Turns places on the whole picture into places in a shape (0–1 of its box). */
export function intoShape(s: Surface) {
  const inv = homography(s.corners, [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }]);
  return (k: { x: number; y: number }) => { const p = inv && apply(inv, k); return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? p : null; };
}
/** The drummer's place inside a shape. */
export const kitIn = (s: Surface, k: { x: number; y: number }) => intoShape(s)(k);

/** Is anything in this shape still moving or loading? Still pictures and colours aren't redrawn every frame. */
function moving(s: Surface): boolean {
  return contentsOf(s).some((c, i) => {
    if (c.kind === "effects") return !!c.effects?.length;
    if (c.kind !== "media" || !c.mediaId) return false;
    const el = clipEl(s.cells ? s.cells[i].id : s.id, c.mediaId, c.clip);
    if (!el || el instanceof HTMLCanvasElement) return true;
    return el instanceof HTMLVideoElement ? !el.paused || el.seeking || el.readyState < 2 : !el.complete;
  });
}

export function WarpSurface({ s, W, H, test, bpm, editing, energy, calm }: { calm?: Sensory; s: Surface; W: number; H: number; test: boolean; bpm: number; editing: boolean; energy?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const props = useRef({ s, W, H, test, bpm, editing });
  props.current = { s, W, H, test, bpm, editing };
  const cam = showsLive(s) && !isAway(); // a phone remote must not start its own camera
  useEffect(() => {
    if (!cam) return;
    acquireLive();
    if (liveCam.status === "off") startLive();
    return releaseLive;
  }, [cam]);
  const dance = hasFx(s, "dance") && !isAway();
  useEffect(() => (dance ? holdDance() : undefined), [dance]);
  useEffect(() => {
    const c = ref.current!, ctx = c.getContext("2d")!, flat = document.createElement("canvas"), fctx = flat.getContext("2d")!;
    let raf = 0, still = 0, was: unknown[] = [];
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const { s, W, H, test, bpm, editing } = props.current, dpr = Math.min(2, devicePixelRatio || 1);
      const t = performance.now(), resting = breakLeft(band()) !== null, pads = padsBusy(t);
      const now = [s, W, H, test, editing, dpr, band(), resting, pads, sensoryOn(), isQuiet()];
      const same = now.every((v, i) => v === was[i]);
      still = same && (test || (!resting && !pads && !moving(s))) && maskReady(s) ? still + 1 : 0;
      if (still > 2 || !W || !H) return; // drawn a couple more times after everything settles, then left alone
      was = now;
      const geo = surfaceGeo(s), edge = surfaceOutline(s), b = boundsOf(edge);
      const x0 = Math.floor(Math.max(0, b.x0 * W)) - 1, y0 = Math.floor(Math.max(0, b.y0 * H)) - 1;
      const w = Math.ceil(Math.min(W, b.x1 * W)) + 1 - x0, h = Math.ceil(Math.min(H, b.y1 * H)) + 1 - y0;
      c.style.display = w > 2 && h > 2 ? "" : "none";
      if (w <= 2 || h <= 2) return; // entirely off the stage
      const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
      if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
      Object.assign(c.style, { left: `${x0}px`, top: `${y0}px`, width: `${w}px`, height: `${h}px` });
      // the flat picture is about the size the shape has on screen; effects are capped lower, to stay smooth on a phone
      const q = s.corners, len = (i: number, j: number) => Math.hypot((q[i].x - q[j].x) * W, (q[i].y - q[j].y) * H);
      const fw0 = Math.max(16, (len(0, 1) + len(3, 2)) / 2), fh0 = Math.max(16, (len(0, 3) + len(1, 2)) / 2);
      const k = Math.min(dpr, (contentsOf(s).some((x) => x.kind === "effects") ? 1024 : 2048) / Math.max(fw0, fh0));
      const fw = Math.max(16, Math.round(fw0 * k)), fh = Math.max(16, Math.round(fh0 * k));
      if (flat.width !== fw || flat.height !== fh) { flat.width = fw; flat.height = fh; }
      const a = frameAudio(t);
      fctx.setTransform(fw / fw0, 0, 0, fh / fh0, 0, 0); // effects are drawn in screen pixels, so line widths match
      paintSurface(fctx, s, fw0, fh0, beatAt(t, bpm), a.level, a.bands, test, editing, hasFx(s, "burst") ? kitIn(s, band().kit ?? KIT) : null, sensoryOn() || contentsOf(s).some((x) => x.effects?.some((e) => isSlow(e.id))) ? intoShape(s) : null);
      drawWarped(ctx, flat, geo, edge, (x, y) => ({ x: (x * W - x0) * dpr, y: (y * H - y0) * dpr }));
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="warp" style={{ opacity: s.opacity, mixBlendMode: s.blend, filter: lookFilter(s.brightness, energy, calm), transition: calm?.on ? "filter 0.8s ease" : undefined }} />;
}
