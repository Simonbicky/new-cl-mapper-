export type Snap = "hidden" | "peek" | "full";
const ORDER: Snap[] = ["hidden", "peek", "full"];

/** Top edge of the panel for each size. Short leaves half the screen free; a sideways phone has less height to share. */
export function sheetTop(snap: Snap, viewportH: number): number {
  if (snap === "hidden") return viewportH;
  if (viewportH < 500) return viewportH * (snap === "peek" ? 0.3 : 0.1);
  return viewportH * (snap === "peek" ? 0.5 : 0.2);
}

/** Where the sheet settles after a drag. dragEndY = top edge of sheet in px from viewport top; velocityY in px/ms (+ = down). */
export function snapFor(dragEndY: number, velocityY: number, viewportH: number): Snap {
  const gap = (s: Snap) => Math.abs(sheetTop(s, viewportH) - dragEndY);
  const nearest = ORDER.reduce((a, b) => (gap(b) < gap(a) ? b : a));
  if (Math.abs(velocityY) <= 1) return nearest;
  // a flick moves one level from where the finger was heading
  const fromIdx = ORDER.indexOf(nearest);
  const idx = velocityY > 0 ? Math.max(0, fromIdx - 1) : Math.min(2, fromIdx + 1);
  return ORDER[idx];
}

/** How far to slide the stage up so the shape being edited (top..bottom, px) sits in the space above the panel. */
export function liftFor(top: number, bottom: number, visible: number): number {
  const lo = 60, hi = visible - 24; // clear of the mode button and the panel's edge
  if (bottom <= hi) return 0;
  return Math.max(0, bottom - top <= hi - lo ? (top + bottom - lo - hi) / 2 : top - lo);
}
