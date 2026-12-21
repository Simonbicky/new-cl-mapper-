// Masks hide part of a shape (or keep only part of it), with optional soft edges.
// Everything is drawn into one SVG that the browser uses as the shape's mask-image.
import { uid, type Mask, type Pt, type ShapeId, type Surface } from "../../store/session";
import { outerPolys, polys, svgD } from "./shapes";

export function makeMask(shape: ShapeId | "free", points?: Pt[]): Mask {
  if (shape === "free" && points?.length) {
    const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { id: uid(), shape, points, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, rot: 0, mode: "hide", feather: 0.02, on: true };
  }
  return { id: uid(), shape, x: 0.35, y: 0.35, w: 0.3, h: 0.3, rot: 0, mode: "hide", feather: 0.02, on: true };
}

/** A mask's outlines in pixels of a bw×bh box. */
export function maskPx(m: Mask, bw: number, bh: number): Pt[][] {
  if (m.shape === "free") return [(m.points ?? []).map((p) => ({ x: p.x * bw, y: p.y * bh }))];
  const cx = (m.x + m.w / 2) * bw, cy = (m.y + m.h / 2) * bh, a = (m.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return polys(m.shape).map((r) => r.map((p) => {
    const lx = (p.x - 0.5) * m.w * bw, ly = (p.y - 0.5) * m.h * bh;
    return { x: cx + lx * c - ly * s, y: cy + lx * s + ly * c };
  }));
}

/** Move a mask by a 0–1 offset. */
export function moveMask(m: Mask, dx: number, dy: number): Mask {
  return { ...m, x: m.x + dx, y: m.y + dy, points: m.points?.map((p) => ({ x: p.x + dx, y: p.y + dy })) };
}

/** Resize a mask about its centre to a new 0–1 width and height. */
export function resizeMask(m: Mask, w: number, h: number): Mask {
  w = Math.max(0.02, w); h = Math.max(0.02, h);
  const cx = m.x + m.w / 2, cy = m.y + m.h / 2;
  const points = m.points?.map((p) => ({ x: cx + ((p.x - cx) * w) / (m.w || 1), y: cy + ((p.y - cy) * h) / (m.h || 1) }));
  return { ...m, x: cx - w / 2, y: cy - h / 2, w, h, points };
}

const n1 = (v: number) => Math.round(v * 10) / 10;

/** True when the shape needs the SVG mask rather than a plain clip-path. */
export const needsMask = (s: Surface) => (s.soft ?? 0) > 0 || !!s.masks?.some((m) => m.on);

/** SVG mask image (as a CSS url) for a surface drawn in a bw×bh box, or undefined if none is needed. */
export function maskImage(s: Surface, bw: number, bh: number): string | undefined {
  if (!needsMask(s)) return undefined;
  const on = (s.masks ?? []).filter((m) => m.on);
  const keeps = on.filter((m) => m.mode === "keep"), hides = on.filter((m) => m.mode === "hide");
  const px = (f: number) => n1(f * Math.min(bw, bh));
  const filt = (id: string, f: number) => (f > 0 ? `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${px(f)}"/></filter>` : "");
  const use = (id: string, f: number) => (f > 0 ? ` filter="url(#${id})"` : "");
  const toPx = (p: Pt) => ({ x: p.x * bw, y: p.y * bh });
  const soft = s.soft ?? 0;
  // soft edges shrink the shape slightly first, so the fade happens inside the frame rather than spilling past it
  const inset = soft > 0 ? Math.min(0.2, soft) * 0.5 : 0;
  const outerMap = (p: Pt) => toPx({ x: inset + p.x * (1 - 2 * inset), y: inset + p.y * (1 - 2 * inset) });
  const defs = [filt("fo", soft), ...on.map((m, i) => filt(`f${i}`, m.feather))].join("");
  const keepMask = keeps.length
    ? `<mask id="k" maskUnits="userSpaceOnUse" x="0" y="0" width="${n1(bw)}" height="${n1(bh)}"><rect width="100%" height="100%" fill="black"/>${keeps.map((m) => `<path fill="white" fill-rule="evenodd" d="${svgD(maskPx(m, bw, bh))}"${use(`f${on.indexOf(m)}`, m.feather)}/>`).join("")}</mask>`
    : "";
  const body = `<g${keeps.length ? ` mask="url(#k)"` : ""}><path fill="white" fill-rule="evenodd" d="${svgD(outerPolys(s), outerMap)}"${use("fo", soft)}/>${hides.map((m) => `<path fill="black" fill-rule="evenodd" d="${svgD(maskPx(m, bw, bh))}"${use(`f${on.indexOf(m)}`, m.feather)}/>`).join("")}</g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${n1(bw)}" height="${n1(bh)}" viewBox="0 0 ${n1(bw)} ${n1(bh)}"><defs>${defs}${keepMask}<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${n1(bw)}" height="${n1(bh)}">${body}</mask></defs><rect width="100%" height="100%" fill="white" mask="url(#m)"/></svg>`;
  return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
}
