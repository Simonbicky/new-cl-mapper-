import { useEffect, useRef } from "react";
import { isDoubleTap } from "./perform";

/** Double-click or double-tap the stage to put the open menu away. */
export function useCloseOnDoubleTap(on: boolean, close: () => void) {
  const f = useRef(close); f.current = close;
  useEffect(() => {
    if (!on) return;
    let last: { t: number; x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.(".stage") || (e.target as Element).closest("button")) { last = null; return; }
      const tap = { t: performance.now(), x: e.clientX, y: e.clientY };
      if (isDoubleTap(last, tap)) { last = null; f.current(); } else last = tap;
    };
    window.addEventListener("pointerdown", down, true); // capture: shapes stop propagation
    return () => window.removeEventListener("pointerdown", down, true);
  }, [on]);
}
