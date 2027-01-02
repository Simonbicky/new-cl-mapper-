import { useCallback, useEffect, useRef, useState } from "react";

/** Two taps close together in time and place. */
export function isDoubleTap(a: { t: number; x: number; y: number } | null, b: { t: number; x: number; y: number }) {
  return !!a && b.t - a.t < 400 && Math.hypot(b.x - a.x, b.y - a.y) < 48;
}

export function usePerform() {
  const [on, setOn] = useState(false);
  /** The Exit button is bright just after entering and after any touch or mouse move, then dims. */
  const [awake, setAwake] = useState(true);
  const lock = useRef<WakeLockSentinel | null>(null);

  const enter = useCallback(async () => {
    setOn(true);
    document.documentElement.requestFullscreen?.().catch(() => {}); // Mac/Android; iPhone uses Home Screen mode
    try { lock.current = await navigator.wakeLock?.request("screen"); } catch { /* not allowed: show still runs */ }
  }, []);
  const exit = useCallback(() => {
    setOn(false);
    lock.current?.release().catch(() => {});
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);

  useEffect(() => {
    if (!on) return;
    let last: { t: number; x: number; y: number } | null = null, timer = 0, full = !!document.fullscreenElement;
    const wake = () => { setAwake(true); clearTimeout(timer); timer = window.setTimeout(() => setAwake(false), 4000); };
    const onTap = (e: PointerEvent) => {
      wake();
      if ((e.target as Element | null)?.closest?.("[data-touch]")) { last = null; return; } // touching the light mustn't end the show: Exit and Esc still do
      const tap = { t: performance.now(), x: e.clientX, y: e.clientY };
      if (isDoubleTap(last, tap)) exit();
      last = tap;
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && exit();
    // in full screen the browser keeps the first Esc for itself, so leaving full screen also leaves Perform
    const onFull = () => { if (document.fullscreenElement) full = true; else if (full) exit(); };
    const onVis = async () => { // iOS drops the wake lock when the app is hidden
      if (document.visibilityState === "visible") try { lock.current = await navigator.wakeLock?.request("screen"); } catch { /* ignore */ }
    };
    wake();
    document.addEventListener("visibilitychange", onVis);
    document.addEventListener("fullscreenchange", onFull);
    window.addEventListener("pointerdown", onTap, true); // capture: shapes stop propagation
    window.addEventListener("pointermove", wake);
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVis); document.removeEventListener("fullscreenchange", onFull);
      window.removeEventListener("pointerdown", onTap, true); window.removeEventListener("pointermove", wake); window.removeEventListener("keydown", onKey);
    };
  }, [on, exit]);

  return { on, awake, enter, exit };
}

const KEY = "tfdemo-exit-fade";
/** Hide the Exit button completely when idle (for a phone mirrored to the projector). Any touch brings it back. */
export const exitFades = () => localStorage.getItem(KEY) === "1";
export const setExitFades = (v: boolean) => localStorage.setItem(KEY, v ? "1" : "0");
