import { useEffect, useReducer, useRef } from "react";
import { acquireLive, live, onLive, releaseLive, startLive } from "./live";

/** Shows the shared live ghost feed; a tap starts the camera (iPhone needs one). */
export function LiveView({ fit = "fit", style, className }: { fit?: "fit" | "fill" | "stretch"; style?: React.CSSProperties; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    acquireLive();
    const off = onLive(rerender);
    if (live.status === "off") startLive(); // works without a tap on the Mac; iPhone may need the tap below
    let raf = 0;
    const copy = () => {
      raf = requestAnimationFrame(copy);
      const c = ref.current, src = live.canvas;
      if (!c || !src.width) return;
      if (c.width !== src.width || c.height !== src.height) { c.width = src.width; c.height = src.height; }
      c.getContext("2d")!.drawImage(src, 0, 0);
    };
    copy();
    return () => { cancelAnimationFrame(raf); off(); releaseLive(); };
  }, []);
  const objectFit = fit === "fit" ? "contain" : fit === "fill" ? "cover" : "fill";
  return (
    <>
      <canvas ref={ref} className={className} style={{ width: "100%", height: "100%", objectFit, display: "block", background: "#000", ...style }} />
      {live.status !== "on" && (
        <button className="live-start edit-only" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); startLive(); }}>
          {live.status === "starting" ? live.message : live.status === "error" ? live.message : "Tap to start the live ghost"}
        </button>
      )}
    </>
  );
}
