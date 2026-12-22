import { useEffect, useRef } from "react";
import type { Pt } from "../../store/session";

const R = 60, ZOOM = 3;

/** A magnified view of the point under the finger, redrawn while it moves. Sits on the side away from the finger. */
export function Loupe({ at, outlines, W, H }: { at: Pt; outlines: Pt[][]; W: number; H: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const now = useRef({ at, outlines, W, H });
  now.current = { at, outlines, W, H };
  useEffect(() => {
    const c = ref.current!, ctx = c.getContext("2d")!, stage = c.closest(".stage")!, dpr = Math.min(2, devicePixelRatio || 1);
    c.width = c.height = R * 2 * dpr;
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const { at, outlines, W, H } = now.current;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.setTransform(dpr * ZOOM, 0, 0, dpr * ZOOM, dpr * (R - at.x * W * ZOOM), dpr * (R - at.y * H * ZOOM));
      const o = stage.getBoundingClientRect();
      for (const el of stage.querySelectorAll<HTMLImageElement | HTMLVideoElement | HTMLCanvasElement>(".map-bg img, .map-bg video, canvas.warp")) {
        const w = el instanceof HTMLImageElement ? el.naturalWidth : el instanceof HTMLVideoElement ? el.videoWidth : el.width;
        const h = el instanceof HTMLImageElement ? el.naturalHeight : el instanceof HTMLVideoElement ? el.videoHeight : el.height;
        const r = el.getBoundingClientRect();
        if (!w || !h || !r.width || !r.height) continue;
        const cs = getComputedStyle(el), k = cs.objectFit === "cover" ? Math.max(r.width / w, r.height / h) : cs.objectFit === "contain" ? Math.min(r.width / w, r.height / h) : 0;
        const dw = k ? w * k : r.width, dh = k ? h * k : r.height;
        ctx.globalAlpha = +cs.opacity;
        ctx.globalCompositeOperation = cs.mixBlendMode === "screen" ? "screen" : "source-over";
        ctx.drawImage(el, r.left - o.left + (r.width - dw) / 2, r.top - o.top + (r.height - dh) / 2, dw, dh);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = "#f5b04c"; ctx.lineWidth = 0.6;
      for (const p of outlines) {
        ctx.beginPath();
        p.forEach((q, i) => (i ? ctx.lineTo(q.x * W, q.y * H) : ctx.moveTo(q.x * W, q.y * H)));
        ctx.closePath(); ctx.stroke();
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, []);
  return <div className={`stage-loupe ${at.x < 0.5 ? "right" : "left"}`} aria-hidden><canvas ref={ref} /></div>;
}
