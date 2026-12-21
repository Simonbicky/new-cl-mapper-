import { useCallback, useEffect, useRef, useState } from "react";

export function usePerform() {
  const [on, setOn] = useState(false);
  const lock = useRef<WakeLockSentinel | null>(null);
  const taps = useRef<number[]>([]);

  const enter = useCallback(async () => {
    setOn(true);
    try { lock.current = await navigator.wakeLock?.request("screen"); } catch { /* not allowed: show still runs */ }
    document.documentElement.requestFullscreen?.().catch(() => {}); // Mac/Android; iPhone uses Home Screen mode
  }, []);
  const exit = useCallback(() => {
    setOn(false);
    lock.current?.release().catch(() => {});
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);

  useEffect(() => {
    if (!on) return;
    const onTap = () => {
      const now = performance.now();
      taps.current = [...taps.current.filter((t) => now - t < 600), now];
      if (taps.current.length >= 3) { taps.current = []; exit(); }
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && exit();
    const onVis = async () => { // iOS drops the wake lock when the app is hidden
      if (document.visibilityState === "visible") try { lock.current = await navigator.wakeLock?.request("screen"); } catch { /* ignore */ }
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pointerdown", onTap);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("pointerdown", onTap); window.removeEventListener("keydown", onKey); document.removeEventListener("visibilitychange", onVis); };
  }, [on, exit]);

  return { on, enter, exit };
}
