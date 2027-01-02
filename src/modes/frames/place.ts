// Turning, moving, enlarging and flipping what's inside a shape, without touching the shape.
import type { Content } from "../../store/session";

export type Place = NonNullable<Content["place"]>;
export const PLAIN: Required<Place> = { turn: 0, zoom: 1, x: 0, y: 0, flipX: false, flipY: false };
export const placeOf = (c: Content): Required<Place> => ({ ...PLAIN, ...c.place });
/** Only what differs from plain is kept, and nothing at all when it's all back. */
export function withPlace(c: Content, p: Partial<Place>): Content {
  const now = { ...placeOf(c), ...p }, keep = Object.fromEntries(Object.entries(now).filter(([k, v]) => v !== PLAIN[k as keyof Place]));
  return { ...c, place: Object.keys(keep).length ? (keep as Place) : undefined };
}
/** How big something has to be, before it's turned, to cover a w × h shape once it has been. */
export function coverSize(w: number, h: number, deg: number): { w: number; h: number } {
  const a = (deg * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return { w: w * c + h * s, h: w * s + h * c };
}
/** Draw from now on in the turned, moved and enlarged place, with 0,0 in the middle. */
export function enter(ctx: CanvasRenderingContext2D, p: Required<Place>, w: number, h: number) {
  ctx.translate(w / 2 + p.x * w, h / 2 + p.y * h); ctx.rotate((p.turn * Math.PI) / 180); ctx.scale(p.zoom * (p.flipX ? -1 : 1), p.zoom * (p.flipY ? -1 : 1));
}
/** Where a point of the shape falls in what was drawn there (both in the shape's pixels), so touches still land in the right place. */
export function leave(p: Required<Place>, w: number, h: number, size: { w: number; h: number }, q: { x: number; y: number }) {
  const a = (-p.turn * Math.PI) / 180, dx = q.x - w / 2 - p.x * w, dy = q.y - h / 2 - p.y * h, x = (dx * Math.cos(a) - dy * Math.sin(a)) / p.zoom * (p.flipX ? -1 : 1), y = (dx * Math.sin(a) + dy * Math.cos(a)) / p.zoom * (p.flipY ? -1 : 1);
  return { x: (x / size.w + 0.5) * w, y: (y / size.h + 0.5) * h };
}
