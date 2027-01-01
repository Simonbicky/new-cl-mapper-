import { useEffect, useRef, useState } from "react";
import { MediaView } from "../../media/MediaPicker";
import type { Passenger, RailwayState } from "../../store/session";
import type { ModeProps } from "../types";
import { drawPlatform, isArdee } from "./platform";

export function RailwayStage({ session, update, perform, setFocusRight }: ModeProps) {
  const r = session.railway;
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: string; x: number; y: number; px: number; pf: number } | null>(null);
  const set = (p: Partial<RailwayState>) => update({ railway: { ...session.railway, ...p } });
  const sel = !perform ? r.passengers.find((p) => p.id === r.sel) : undefined;

  useEffect(() => setFocusRight(!!sel && sel.x > 0.6), [sel?.id, sel?.x]);
  useEffect(() => {
    const draw = () => {
      const c = canvas.current, w = wrap.current;
      if (!c || !w) return;
      const dpr = Math.min(2, devicePixelRatio || 1);
      c.width = Math.round(w.clientWidth * dpr); c.height = Math.round(w.clientHeight * dpr);
      drawPlatform(c.getContext("2d")!, c.width, c.height);
    };
    draw();
    const ro = new ResizeObserver(draw);
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  const down = (e: React.PointerEvent, p: Passenger) => {
    if (perform) return;
    e.stopPropagation();
    wrap.current!.setPointerCapture(e.pointerId);
    drag.current = { id: p.id, x: e.clientX, y: e.clientY, px: p.x, pf: p.feet };
    if (r.sel !== p.id) set({ sel: p.id });
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const b = wrap.current!.getBoundingClientRect();
    const x = Math.min(0.97, Math.max(0.03, d.px + (e.clientX - d.x) / b.width));
    const feet = Math.min(0.99, Math.max(0.3, d.pf + (e.clientY - d.y) / b.height));
    set({ passengers: r.passengers.map((p) => (p.id === d.id ? { ...p, x, feet } : p)) });
  };
  const boxOutput = !r.showBackdrop;

  return (
    <div className="stage railway-stage" onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}
      onPointerDown={() => !perform && r.sel && set({ sel: undefined })}>
    <div ref={wrap} className="railway-scene">
      <canvas ref={canvas} className="railway-bg" style={{ opacity: r.showBackdrop && !r.backdropId ? 1 : 0 }} />
      {r.showBackdrop && r.backdropId && <MediaView id={r.backdropId} fit="fill" className="railway-photo" />}
      {r.passengers.map((p) => (
        <Body key={p.id} natural={isArdee(r.backdropId) && r.showBackdrop} className={`passenger ${p.id === sel?.id ? "sel" : ""}`} onPointerDown={(e) => down(e, p)}
          style={{ left: `${p.x * 100}%`, top: `${p.feet * 100}%`, height: `${p.scale * 100}%`, mixBlendMode: boxOutput ? "normal" : "screen",
            transform: `translate(-50%, -100%)${boxOutput && p.flip ? " scaleY(-1)" : ""}` }}>
          <MediaView id={p.mediaId} fit="fit" />
        </Body>
      ))}
    </div>
      {!perform && !r.passengers.length && (
        <div className="empty-hint">Ghosts of the Railway Walk<small>Tap Controls and become a 1920s passenger</small></div>
      )}
      {!perform && boxOutput && <div className="view-tag">Ghosts only — for the phone under the pane</div>}
    </div>
  );
}

/** A passenger's box. natural: as wide as the clip itself, so a wide clip (a porter with his trolley) stands at full height instead of being shrunk into a tall box. */
function Body({ natural, style, children, ...rest }: { natural: boolean } & React.ComponentProps<"div">) {
  const ref = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState<number>();
  useEffect(() => {
    const el = ref.current!;
    const read = () => { const m = el.querySelector("video, img"); const w = m instanceof HTMLVideoElement ? m.videoWidth : (m as HTMLImageElement | null)?.naturalWidth, h = m instanceof HTMLVideoElement ? m.videoHeight : (m as HTMLImageElement | null)?.naturalHeight; if (w && h) setRatio(w / h); };
    read();
    for (const t of ["loadedmetadata", "load"]) el.addEventListener(t, read, true); // these don't bubble, so listen on the way down
    return () => { for (const t of ["loadedmetadata", "load"]) el.removeEventListener(t, read, true); };
  }, []);
  return <div ref={ref} {...rest} style={{ ...style, ...(natural && ratio ? { aspectRatio: ratio } : {}) }}>{children}</div>;
}
