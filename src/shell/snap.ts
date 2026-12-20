export type Snap = "hidden" | "peek" | "full";
const ORDER: Snap[] = ["hidden", "peek", "full"];
export const PEEK_PX = 128;

/** Where the sheet settles after a drag. dragEndY = top edge of sheet in px from viewport top; velocityY in px/ms (+ = down). */
export function snapFor(dragEndY: number, velocityY: number, viewportH: number): Snap {
  const tops: Record<Snap, number> = { hidden: viewportH, peek: viewportH - PEEK_PX, full: viewportH * 0.3 };
  const nearest = ORDER.reduce((a, b) => (Math.abs(tops[b] - dragEndY) < Math.abs(tops[a] - dragEndY) ? b : a));
  if (Math.abs(velocityY) <= 1) return nearest;
  // a flick moves one level from where the finger was heading
  const fromIdx = ORDER.indexOf(nearest);
  const idx = velocityY > 0 ? Math.max(0, fromIdx - 1) : Math.min(2, fromIdx + 1);
  return ORDER[idx];
}
