// Two effects made for a band in front of a backdrop. Both are drawn in the shape's own flat box.
import { band, beatHits, C2, liveHits } from "../../live/band";
import type { Pt } from "../../store/session";
import { dancePicture } from "../../media/dance";
import { micOn } from "./audio";
import { tint, type Draw } from "./moreFx";

const TAU = Math.PI * 2, fr = (v: number) => v - Math.floor(v), rnd = (n: number) => fr(Math.sin(n * 12.9898 + 9.2) * 43758.5453);
/** Where the kit is in the box being painted (pixels), or null to use the bottom middle. */
let kitAt: Pt | null = null;
export const setKitAt = (p: Pt | null) => { kitAt = p; };
let silhouette: HTMLCanvasElement | null = null;

export const BAND_FX = {
  /** Rings and sparks thrown out from behind the drummer on each kick. */
  burst: ({ ctx, b, e, t }: Draw) => {
    const x = kitAt?.x ?? b.x + b.w / 2, y = kitAt?.y ?? b.y + b.h * 0.85, base = ctx.globalAlpha, other = band().tint ? band().c2 ?? C2 : "#ffffff";
    const far = Math.max(...[[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].map(([p, q]) => Math.hypot(p - x, q - y)), 1), thick = far * 0.02;
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    // slow, faint rays, so the wall isn't dead between kicks
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + t * 0.03, g = ctx.createRadialGradient(x, y, 0, x, y, far);
      g.addColorStop(0, tint(e.color, 0.26)); g.addColorStop(1, tint(e.color, 0.02)); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * far * 1.1, y + Math.sin(a) * far * 1.1); ctx.lineTo(x + Math.cos(a + 0.26) * far * 1.1, y + Math.sin(a + 0.26) * far * 1.1); ctx.fill();
    }
    for (const h of liveHits(micOn()) ?? beatHits(t)) {
      const p = h.age / 2.4; if (p >= 1) continue;
      const out = 1 - (1 - p) ** 2.4, r = far * out, fade = (1 - p) ** 1.6 * h.v;
      const flash = Math.exp(-h.age * 4) * h.v, gr = far * (0.35 + 0.2 * h.v), g = ctx.createRadialGradient(x, y, 0, x, y, gr);
      g.addColorStop(0, tint("#ffffff", flash)); g.addColorStop(0.35, tint(e.color, flash * 0.7)); g.addColorStop(1, tint(e.color, 0));
      ctx.globalAlpha = base; ctx.fillStyle = g; ctx.fillRect(x - gr, y - gr, gr * 2, gr * 2);
      for (const [lw, al] of [[thick * 4, 0.22], [thick * (1.3 - p), 0.95]]) { ctx.strokeStyle = tint(e.color, al * fade); ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, Math.max(1, r), 0, TAU); ctx.stroke(); }
      for (let i = 0; i < 44; i++) {
        const a = ((i + rnd(h.seed + i)) / 44) * TAU, k = 0.5 + rnd(h.seed * 1.3 + i * 2) * 0.6, r1 = r * k, r0 = Math.max(0, r1 - far * 0.12 * (1 - p) * k);
        ctx.strokeStyle = tint(i % 3 ? e.color : other, fade); ctx.lineWidth = thick * (0.3 + 0.5 * rnd(i * 3.7));
        ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.stroke();
      }
    }
  },
  /** Whoever is moving in front of the camera, as light. */
  dance: ({ ctx, b, e, t }: Draw) => {
    const pic = dancePicture(); if (!pic) return;
    const c = (silhouette ??= document.createElement("canvas")), k = c.getContext("2d"); if (!k) return;
    if (c.width !== pic.width || c.height !== pic.height) { c.width = pic.width; c.height = pic.height; }
    k.globalCompositeOperation = "copy"; k.drawImage(pic, 0, 0);
    // the two colours drift across the crowd
    const s = Math.sin(t * 0.15) * 0.25, g = k.createLinearGradient(c.width * s, 0, c.width * (1 + s), c.height);
    g.addColorStop(0, e.color); g.addColorStop(0.5, band().tint ? "#ffffff" : tint(e.color, 1)); g.addColorStop(1, band().c2 ?? C2);
    k.globalCompositeOperation = "source-in"; k.fillStyle = g; k.fillRect(0, 0, c.width, c.height);
    const sc = Math.max(b.w / c.width, b.h / c.height), w = c.width * sc, h = c.height * sc, x = b.x + (b.w - w) / 2, y = b.y + (b.h - h) / 2, a = ctx.globalAlpha;
    ctx.globalCompositeOperation = "lighter"; ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = a * 0.22; for (const d of [-1, 1]) { ctx.drawImage(c, x + d * b.w * 0.012, y, w, h); ctx.drawImage(c, x, y + d * b.w * 0.012, w, h); }
    ctx.globalAlpha = a; ctx.drawImage(c, x, y, w, h);
  },
};
export type BandFxId = keyof typeof BAND_FX;
