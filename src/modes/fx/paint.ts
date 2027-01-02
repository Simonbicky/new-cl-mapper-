import { clipOf, clipVideo } from "../../media/clip";
import type { ClipSet } from "../../store/session";
import { MORE, type MoreId } from "./moreFx";
import { isShader, shade } from "./shaderFx";
import { paintSoft, paintTouch, playIn } from "./calmFx";
import { isLiving, paintLiving } from "./livingFx";
import { isSlow, sensoryOn } from "../../live/sensory";
import { paintText } from "./textFx";
import { BOX_FX, type BoxFxId } from "./boxFx";
import { BAND_FX, type BandFxId } from "./bandFx";
import { timeFor } from "../../live/band";
// Draws one effect inside a shape. Shared by the FX tab and the Frames tab.
import type { Effect, Pt } from "../../store/session";
import { compositeFor, effectAlpha } from "./effects";
import { isAway, mediaInfo } from "../../store/db";
import { drawnVideo } from "../../media/play";
import { acquireLive, live, LIVE_ID, startLive } from "../../media/live";

export function path(ctx: CanvasRenderingContext2D, pts: Pt[], W: number, H: number) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x * W, p.y * H) : ctx.moveTo(p.x * W, p.y * H)));
  ctx.closePath();
}
const bbox = (pts: Pt[], W: number, H: number) => {
  const xs = pts.map((p) => p.x * W), ys = pts.map((p) => p.y * H);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};
// cheap repeatable noise for sparkle positions
const rnd = (n: number) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

// media inside shapes: one element per library item, kept playing
/** Why something in a shape is showing nothing. */
export type Trouble = "missing" | "unreadable";
const troubles = new Map<string, Trouble>();
const watching = new Set<() => void>();
export const mediaTrouble = (id?: string) => (id ? troubles.get(id) : undefined);
export const onTrouble = (f: () => void) => { watching.add(f); return () => { watching.delete(f); }; };
const trouble = (id: string, t: Trouble) => { troubles.set(id, t); watching.forEach((f) => f()); };
const mediaEls = new Map<string, HTMLVideoElement | HTMLImageElement | null>();
export function mediaEl(id: string): HTMLVideoElement | HTMLImageElement | HTMLCanvasElement | null | undefined {
  if (id === LIVE_ID) { if (isAway()) return null; if (live.status === "off") { acquireLive(); startLive(); } return live.canvas; }
  if (mediaEls.has(id)) return mediaEls.get(id);
  mediaEls.set(id, null);
  mediaInfo(id).then((m) => {
    if (!m) return trouble(id, "missing");
    const url = m.url;
    if (m.kind === "video") {
      const v = drawnVideo(url, id); v.addEventListener("error", () => trouble(id, "unreadable")); mediaEls.set(id, v);
    } else { const im = new Image(); im.onerror = () => trouble(id, "unreadable"); im.src = url; mediaEls.set(id, im); }
  });
  return null;
}

/** The same, for a shape with clip settings of its own. owner: the shape's or window's id. */
const clipUrls = new Map<string, string | null>();
export function clipEl(owner: string, id: string, clip?: ClipSet) {
  const c = clipOf(clip);
  if (!c || id === LIVE_ID || isAway()) return mediaEl(id);
  const url = clipUrls.get(id);
  if (url) return clipVideo(owner, id, url, c, (i) => { const v = mediaEls.get(i); return v instanceof HTMLVideoElement ? v : null; }, () => trouble(id, "unreadable"));
  if (url === undefined) { clipUrls.set(id, null); mediaInfo(id).then((m) => { if (!m) trouble(id, "missing"); else clipUrls.set(id, m.kind === "video" ? m.url : ""); }); }
  return url === "" ? mediaEl(id) : null; // "" is a photo: nothing to trim
}

type Box = { x: number; y: number; w: number; h: number };
type Ctx = { ctx: CanvasRenderingContext2D; b: Box; e: Effect; t: number; a: number; pts: Pt[]; W: number; H: number; level: number; index: number };
const TAU = Math.PI * 2;
const fr = (v: number) => v - Math.floor(v);
const hexHue = (hex: string) => {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, bl = (n & 255) / 255;
  const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), d = mx - mn;
  if (!d) return 0;
  const h = mx === r ? ((g - bl) / d) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};
let plasmaCan: HTMLCanvasElement | null = null;

/** The newer effects, each drawn inside the shape's bounding box (already clipped to the shape). */
const EXTRA: Partial<Record<Effect["id"], (c: Ctx) => void>> = {
  plasma: ({ ctx, b, e, t }) => {
    const n = 48, m = Math.max(8, Math.round(n * (b.h / Math.max(1, b.w))));
    plasmaCan ??= document.createElement("canvas");
    plasmaCan.width = n; plasmaCan.height = m;
    const pc = plasmaCan.getContext("2d")!, img = pc.createImageData(n, m), h0 = hexHue(e.color);
    for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) {
      const v = Math.sin(x * 0.16 + t) + Math.sin(y * 0.13 + t * 1.3) + Math.sin((x + y) * 0.09 + t * 0.7) + Math.sin(Math.hypot(x - n / 2, y - m / 2) * 0.2 - t);
      const hue = (h0 + v * 45 + 360) % 360, k = (y * n + x) * 4;
      // hsl → rgb at 100% saturation, 55% lightness
      const f = (o: number) => { const q = (o + hue / 30) % 12; return 0.55 - 0.45 * Math.max(-1, Math.min(q - 3, 9 - q, 1)); };
      img.data[k] = f(0) * 255; img.data[k + 1] = f(8) * 255; img.data[k + 2] = f(4) * 255; img.data[k + 3] = 255;
    }
    pc.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(plasmaCan, b.x, b.y, b.w, b.h);
  },
  tunnel: ({ ctx, b, e, t }) => {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, R = Math.hypot(b.w, b.h) / 2;
    ctx.strokeStyle = e.color;
    for (let k = 0; k < 10; k++) {
      const z = fr((k + t) / 10), r = z * z * R;
      ctx.lineWidth = 1 + z * 10; ctx.globalAlpha *= 1; ctx.beginPath(); ctx.ellipse(cx, cy, r * (b.w / Math.max(b.w, b.h)) + 1, r * (b.h / Math.max(b.w, b.h)) + 1, 0, 0, TAU); ctx.stroke();
    }
  },
  spiral: ({ ctx, b, t }) => {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, R = Math.hypot(b.w, b.h), arms = 8, rot = t * 0.6;
    for (let i = 0; i < arms; i += 2) {
      ctx.beginPath(); ctx.moveTo(cx, cy);
      for (let k = 0; k <= 20; k++) { const r = (k / 20) * R, a = rot + (i / arms) * TAU + k * 0.12; ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      for (let k = 20; k >= 0; k--) { const r = (k / 20) * R, a = rot + ((i + 1) / arms) * TAU + k * 0.12; ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      ctx.fill();
    }
  },
  stripes: ({ ctx, b, t }) => {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, L = Math.hypot(b.w, b.h), s = Math.max(10, Math.min(b.w, b.h) / 8);
    ctx.translate(cx, cy); ctx.rotate(Math.PI / 4);
    const off = fr(t * 0.5) * s * 2;
    for (let x = -L - s * 2; x < L; x += s * 2) ctx.fillRect(x + off, -L, s, L * 2);
  },
  checker: ({ ctx, b, t }) => {
    const s = Math.max(10, Math.min(b.w, b.h) / 6), flip = Math.floor(t) % 2;
    for (let y = 0, j = 0; y < b.h; y += s, j++) for (let x = 0, i = 0; x < b.w; x += s, i++) if ((i + j + flip) % 2 === 0) ctx.fillRect(b.x + x, b.y + y, s, s);
  },
  ripple: ({ ctx, b, e, t }) => {
    ctx.strokeStyle = e.color;
    for (let k = 0; k < 3; k++) {
      const n = Math.floor(t) - k, age = fr(t) + k;
      const x = b.x + rnd(n * 3.1) * b.w, y = b.y + rnd(n * 7.7 + 2) * b.h, r = age * Math.max(b.w, b.h) * 0.35;
      ctx.globalAlpha = Math.max(0, 1 - age / 3) * ctx.globalAlpha; ctx.lineWidth = 3;
      for (let q = 0; q < 3; q++) { ctx.beginPath(); ctx.arc(x, y, Math.max(1, r - q * 14), 0, TAU); ctx.stroke(); }
    }
  },
  starfield: ({ ctx, b, t }) => {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, R = Math.hypot(b.w, b.h) / 2;
    for (let i = 0; i < 140; i++) {
      const ang = rnd(i) * TAU, z = fr(rnd(i + 0.5) + t * 0.12), r = z * z * R;
      ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 0.4 + z * 2.6, 0, TAU); ctx.fill();
    }
  },
  snow: ({ ctx, b, t }) => {
    const n = Math.max(30, Math.round((b.w * b.h) / 2500));
    for (let i = 0; i < n; i++) {
      const sp = 0.4 + rnd(i * 2.3), y = fr(rnd(i * 3.1) + t * 0.08 * sp) * (b.h + 10) - 5, x = b.x + fr(rnd(i * 1.7) + Math.sin(t * 0.7 + i) * 0.02) * b.w;
      ctx.beginPath(); ctx.arc(x, b.y + y, 1 + sp * 2, 0, TAU); ctx.fill();
    }
  },
  rain: ({ ctx, b, e, t }) => {
    ctx.strokeStyle = e.color; ctx.lineWidth = 1.5;
    const n = Math.max(40, Math.round((b.w * b.h) / 1800)), len = Math.max(10, b.h * 0.06);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const y = b.y + fr(rnd(i * 4.3) + t * (0.6 + rnd(i) * 0.4)) * (b.h + len) - len, x = b.x + rnd(i * 9.1) * b.w;
      ctx.moveTo(x, y); ctx.lineTo(x - len * 0.15, y + len);
    }
    ctx.stroke();
  },
  smoke: ({ ctx, b, e, t }) => {
    const base = ctx.globalAlpha;
    for (let i = 0; i < 14; i++) {
      const life = fr(rnd(i * 5.1) + t * 0.05), x = b.x + (rnd(i * 2.9) + Math.sin(t * 0.3 + i) * 0.08) * b.w, y = b.y + b.h * (1.1 - life * 1.2), r = Math.max(b.w, b.h) * (0.15 + life * 0.3);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, e.color); g.addColorStop(1, "transparent");
      ctx.globalAlpha = base * 0.35 * Math.sin(life * Math.PI); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  },
  bubbles: ({ ctx, b, e, t }) => {
    ctx.strokeStyle = e.color; ctx.lineWidth = 1.5;
    for (let i = 0; i < 30; i++) {
      const r = 3 + rnd(i * 1.3) * Math.min(b.w, b.h) * 0.06, y = b.y + b.h + r - fr(rnd(i * 7.7) + t * 0.1 * (0.5 + rnd(i))) * (b.h + 2 * r);
      const x = b.x + rnd(i * 3.3) * b.w + Math.sin(t + i) * r;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    }
  },
  spotlight: ({ ctx, b, e, t }) => {
    const x = b.x + b.w * (0.5 + 0.35 * Math.sin(t * 0.7)), y = b.y + b.h * (0.5 + 0.3 * Math.sin(t * 1.1 + 1)), r = Math.min(b.w, b.h) * 0.35;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, e.color); g.addColorStop(0.7, e.color); g.addColorStop(1, "transparent");
    ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.w, b.h);
  },
  outline: ({ ctx, pts, e, t, W, H }) => {
    // a glowing line traced round the shape's edge, with a light that runs around it
    path(ctx, pts, W, H);
    ctx.strokeStyle = e.color; ctx.lineWidth = 8; ctx.shadowColor = e.color; ctx.shadowBlur = 16; ctx.stroke();
    ctx.setLineDash([40, 60]); ctx.lineDashOffset = -t * 60; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 6; ctx.stroke();
  },
  lightning: ({ ctx, b, e, t }) => {
    const n = Math.floor(t * 2), p = fr(t * 2);
    if (rnd(n * 1.9) < 0.55 || p > 0.35) return;
    ctx.globalAlpha *= 1 - p / 0.35;
    ctx.fillStyle = e.color; ctx.globalAlpha *= 0.35; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.globalAlpha /= 0.35;
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.shadowColor = e.color; ctx.shadowBlur = 20;
    let x = b.x + b.w * (0.2 + rnd(n) * 0.6), y = b.y;
    ctx.beginPath(); ctx.moveTo(x, y);
    while (y < b.y + b.h) { y += b.h * (0.06 + rnd(x + y) * 0.08); x += (rnd(y * 1.3 + n) - 0.5) * b.w * 0.18; ctx.lineTo(x, y); }
    ctx.stroke();
  },
  confetti: ({ ctx, b, t }) => {
    // foil: each piece tumbles, and flashes as it catches the light
    const cols = ["#e5484d", "#f5b04c", "#46a758", "#3e63dd", "#b25ce6", "#ffffff", "#ffd766"], m = Math.min(b.w, b.h), base = ctx.globalAlpha;
    for (let i = 0; i < 190; i++) {
      const near = i / 190, sp = 0.05 + 0.085 * near, s = m * (0.005 + 0.014 * near), y = b.y + fr(rnd(i * 6.1) + t * sp * (0.8 + 0.4 * rnd(i))) * (b.h + 4 * s) - 2 * s, x = b.x + rnd(i * 2.2) * b.w + (Math.sin(t * 0.9 + i) + Math.sin(t * 0.37 + i * 3)) * m * 0.018;
      const flip = Math.cos(t * (2.2 + 2 * rnd(i * 3)) + i), flash = Math.max(0, flip) ** 12;
      ctx.save(); ctx.globalAlpha = base * (0.4 + 0.6 * near); ctx.translate(x, y); ctx.rotate(Math.sin(t * 0.8 + i) * 1.4 + i); ctx.scale(1, Math.max(0.08, Math.abs(flip)));
      ctx.fillStyle = cols[i % cols.length]; if (i % 4 === 0) { ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill(); } else ctx.fillRect(-s, -s * 0.6, s * 2, s * 1.2);
      ctx.globalAlpha = base * (flip < 0 ? 0.38 : flash * 0.9); ctx.fillStyle = flip < 0 ? "#000" : "#fff"; if (i % 4 === 0) { ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill(); } else ctx.fillRect(-s, -s * 0.6, s * 2, s * 1.2);
      ctx.restore();
    }
  },
};

export function paint(ctx: CanvasRenderingContext2D, s: { points: Pt[] }, e: Effect, beat: number, index: number, W: number, H: number, level: number, bands: number[]) {
  const a = effectAlpha(e, beat, index, level);
  if (a <= 0) return;
  const b = bbox(s.points, W, H);
  ctx.save();
  path(ctx, s.points, W, H);
  ctx.clip();
  ctx.globalAlpha = a;
  ctx.globalCompositeOperation = compositeFor(e.blend);
  ctx.fillStyle = e.color;
  beat = timeFor(e.id, beat);
  const t = beat * e.speed;
  const play = sensoryOn() || isSlow(e.id) ? playIn(b) : null;
  if (isLiving(e.id)) {
    paintLiving(ctx, e.id, b, e.color, t, play?.hands ?? [], play?.hum ?? 0);
  } else if (isShader(e.id) && shade(ctx, e.id, b, e.color, t, e.react ? level : 0.75, play)) {
    // painted by the graphics chip; below are the drawn versions
  } else if (e.id === "touch") {
    paintTouch(ctx, b, e.color, t);
  } else if (isSlow(e.id)) {
    paintSoft(ctx, b, e.color, t);
  } else if (e.id === "rainbow") {
    const g = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h), h0 = (t * 60 + index * 45) % 360;
    for (let k = 0; k <= 6; k++) g.addColorStop(k / 6, `hsl(${(h0 + k * 60) % 360} 95% 55%)`);
    ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.w, b.h);
  } else if (e.id === "scanner") {
    // two moving-head beams fanning from the bottom of the shape
    for (const side of [-1, 1]) {
      const ang = side * (0.25 + 0.45 * Math.sin(t * Math.PI * 0.5 + (side > 0 ? 1.4 : 0)));
      const ox = b.x + b.w * (side < 0 ? 0.3 : 0.7), oy = b.y + b.h, L = Math.hypot(b.w, b.h) * 1.2, sp = 0.09;
      const g = ctx.createLinearGradient(ox, oy, ox + Math.sin(ang) * L, oy - Math.cos(ang) * L);
      g.addColorStop(0, e.color); g.addColorStop(1, "transparent");
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.sin(ang - sp) * L, oy - Math.cos(ang - sp) * L); ctx.lineTo(ox + Math.sin(ang + sp) * L, oy - Math.cos(ang + sp) * L); ctx.fill();
    }
  } else if (e.id === "fire") {
    const cols = 26, cw = b.w / cols;
    for (let i = 0; i < cols; i++) {
      const fl = 0.45 + 0.35 * Math.sin(t * 5 + i * 1.7) * Math.sin(t * 3.1 + i * 0.6) + 0.2 * rnd(Math.floor(t * 10) + i);
      const h = b.h * Math.max(0.15, Math.min(1, fl * (e.react ? 0.4 + level : 1)));
      const g = ctx.createLinearGradient(0, b.y + b.h, 0, b.y + b.h - h);
      g.addColorStop(0, "#fff2b0"); g.addColorStop(0.25, "#ffb02e"); g.addColorStop(0.6, e.color); g.addColorStop(1, "transparent");
      ctx.fillStyle = g; ctx.fillRect(b.x + i * cw - cw * 0.2, b.y + b.h - h, cw * 1.4, h);
    }
  } else if (e.id === "glitch") {
    const step = Math.floor(t * 8);
    for (let i = 0; i < 9; i++) {
      if (rnd(step * 13 + i) < 0.45) continue;
      const y = b.y + rnd(step * 7 + i * 3) * b.h, hh = b.h * (0.02 + rnd(step + i * 11) * 0.08);
      ctx.fillStyle = i % 3 === 0 ? "#00e5ff" : i % 3 === 1 ? "#ff2bd6" : e.color;
      ctx.fillRect(b.x + (rnd(step * 5 + i) - 0.5) * b.w * 0.3, y, b.w * (0.4 + rnd(i + step) * 0.8), hh);
    }
  } else if (e.id === "bars") {
    const n = 16, bw = b.w / n, lv = bands.length ? bands : Array.from({ length: n }, (_, i) => 0.35 + 0.3 * Math.sin(t * 4 + i * 0.8) * Math.sin(t * 1.3 + i)); // no mic: a gentle stand-in
    for (let i = 0; i < n; i++) {
      const h = b.h * Math.max(0.03, Math.min(1, lv[i % lv.length] * 1.4));
      ctx.fillRect(b.x + i * bw + bw * 0.12, b.y + b.h - h, bw * 0.76, h);
    }
  } else if (e.id === "media") {
    const el = e.mediaId ? mediaEl(e.mediaId) : null;
    const iw = !el ? 0 : "videoWidth" in el ? el.videoWidth : "naturalWidth" in el ? el.naturalWidth : el.width, ih = !el ? 0 : "videoHeight" in el ? el.videoHeight : "naturalHeight" in el ? el.naturalHeight : el.height;
    if (el && iw && ih) { const sc = Math.max(b.w / iw, b.h / ih); ctx.drawImage(el, b.x + (b.w - iw * sc) / 2, b.y + (b.h - ih * sc) / 2, iw * sc, ih * sc); }
  } else if (e.id === "sweep") {
    const t = (beat * e.speed * 0.5) % 1, cx = b.x - b.w * 0.3 + t * b.w * 1.6, bw = b.w * 0.3;
    const g = ctx.createLinearGradient(cx - bw, 0, cx + bw, 0);
    g.addColorStop(0, "transparent"); g.addColorStop(0.5, e.color); g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.fillRect(b.x, b.y, b.w, b.h);
  } else if (e.id === "sparkle") {
    const frame = Math.floor(beat * e.speed * 8);
    const n = Math.max(12, Math.round((b.w * b.h) / 900));
    for (let i = 0; i < n; i++) {
      const tw = rnd(frame * 31 + i);
      if (tw < 0.5) continue;
      ctx.globalAlpha = a * (tw - 0.5) * 2;
      ctx.beginPath();
      ctx.arc(b.x + rnd(i * 7.1) * b.w, b.y + rnd(i * 3.7 + 1) * b.h, 1.5 + tw * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (e.id === "text") {
    paintText(ctx, b, e, t);
  } else if (e.id in BOX_FX) {
    BOX_FX[e.id as BoxFxId]({ ctx, b, e, t, pts: s.points, W, H });
  } else if (e.id in BAND_FX) {
    BAND_FX[e.id as BandFxId]({ ctx, b, e, t, level });
  } else if (e.id in MORE) {
    MORE[e.id as MoreId]({ ctx, b, e, t, level });
  } else if (EXTRA[e.id]) {
    EXTRA[e.id]!({ ctx, b, e, t, a, pts: s.points, W, H, level, index });
  } else {
    ctx.fillRect(b.x, b.y, b.w, b.h);
  }
  ctx.restore();
}
