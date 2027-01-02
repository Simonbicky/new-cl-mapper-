import { useEffect, useRef } from "react";

export type Swipe = "next" | "back" | "dark" | "light";
/** What a finger's path across the screen means, or null if it was a tap, a wobble or too slow. */
export function readSwipe(dx: number, dy: number, ms: number): Swipe | null {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (ms > 1500 || Math.max(ax, ay) < 60 || Math.max(ax, ay) < 1.6 * Math.min(ax, ay)) return null;
  return ax > ay ? (dx < 0 ? "next" : "back") : dy > 0 ? "dark" : "light";
}
/** In Perform on a phone: run the show with one finger, with nothing on the picture. */
export function useSwipes(on: boolean, act: (s: Swipe) => void) {
  const f = useRef(act); f.current = act;
  useEffect(() => {
    if (!on) return;
    let from: { id: number; x: number; y: number; t: number } | null = null;
    const down = (e: PointerEvent) => { from = e.pointerType !== "mouse" && e.isPrimary && !(e.target as Element | null)?.closest?.("[data-touch], button") ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp } : null; };
    const up = (e: PointerEvent) => { const a = from; from = null; if (!a || a.id !== e.pointerId) return; const s = readSwipe(e.clientX - a.x, e.clientY - a.y, e.timeStamp - a.t); if (s) f.current(s); };
    const off = () => { from = null; };
    window.addEventListener("pointerdown", down, true); window.addEventListener("pointerup", up, true); window.addEventListener("pointercancel", off, true);
    return () => { window.removeEventListener("pointerdown", down, true); window.removeEventListener("pointerup", up, true); window.removeEventListener("pointercancel", off, true); };
  }, [on]);
}
