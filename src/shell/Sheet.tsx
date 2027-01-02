import { useEffect, useRef, useState, type ReactNode } from "react";
import { sheetTop, snapFor, type Snap } from "./snap";

type Props = { snap: Snap; onSnap: (s: Snap) => void; label: string; wide?: boolean; /** No toolbar below it, so it can use the whole height. */ bare?: boolean; /** Down the right-hand side instead, this many pixels wide: a phone on its side. */ side?: number; header: ReactNode; children: ReactNode };

export function useViewport() {
  const [v, setV] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => { const f = () => setV({ w: window.innerWidth, h: window.innerHeight }); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  return v;
}
export function useViewportH() {
  const [h, setH] = useState(window.innerHeight);
  useEffect(() => { const f = () => setH(window.innerHeight); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  return h;
}

export function Sheet({ snap, onSnap, label, wide, bare, side, header, children }: Props) {
  const vh = useViewportH();
  const [dragTop, setDragTop] = useState<number | null>(null);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { body.current?.scrollTo(0, 0); }, [label]); // a different panel starts at its top
  const start = useRef({ y: 0, top: 0, t: 0 });

  const down = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    const top = sheetTop(snap, vh);
    start.current = { y: e.clientY, top, t: e.timeStamp };
    setDragTop(top);
  };
  const move = (e: React.PointerEvent) => {
    if (dragTop === null) return;
    setDragTop(Math.max(sheetTop("full", vh), start.current.top + e.clientY - start.current.y));
  };
  const up = (e: React.PointerEvent) => {
    if (dragTop === null) return;
    const s = start.current;
    const moved = Math.abs(e.clientY - s.y);
    const v = (e.clientY - s.y) / Math.max(1, e.timeStamp - s.t);
    setDragTop(null);
    if (moved < 6) return onSnap(snap === "full" ? "peek" : "full"); // tap on handle toggles
    onSnap(snapFor(dragTop, v, vh));
  };

  if (side) return (
    <section className="sheet side" aria-label={label} style={{ width: side, transform: snap === "hidden" ? "translateX(100%)" : undefined }} inert={snap === "hidden"}>
      <div className="sheet-grab">{header}</div>
      <div className="sheet-body" ref={body}>{children}</div>
    </section>
  );
  const top = dragTop ?? sheetTop(snap, vh);
  // the panel is only as tall as the part you can see, so its last setting can always be scrolled to
  const height = vh - Math.min(top, sheetTop("peek", vh));
  return (
    <section className={`sheet ${wide ? "wide" : ""} ${bare ? "bare" : ""}`} aria-label={label} style={{ height, transform: `translateY(${top}px)`, transition: dragTop === null ? undefined : "none" }} inert={snap === "hidden"}>
      <div className="sheet-grab" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <span className="grabber" />
        {header}
      </div>
      <div className="sheet-body" ref={body}>{children}</div>
    </section>
  );
}
