import { useRef, useState, type ReactNode } from "react";
import { PEEK_PX, snapFor, type Snap } from "./snap";

type Props = { snap: Snap; onSnap: (s: Snap) => void; header: ReactNode; children: ReactNode };

export function Sheet({ snap, onSnap, header, children }: Props) {
  const [dragTop, setDragTop] = useState<number | null>(null);
  const start = useRef({ y: 0, top: 0, t: 0, lastY: 0, lastT: 0 });
  const vh = () => window.innerHeight;
  const topFor = (s: Snap) => (s === "hidden" ? vh() : s === "peek" ? vh() - PEEK_PX : vh() * 0.3);

  const down = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    const top = topFor(snap);
    start.current = { y: e.clientY, top, t: e.timeStamp, lastY: e.clientY, lastT: e.timeStamp };
    setDragTop(top);
  };
  const move = (e: React.PointerEvent) => {
    if (dragTop === null) return;
    const s = start.current;
    setDragTop(Math.max(vh() * 0.3, s.top + e.clientY - s.y));
    s.lastY = e.clientY; s.lastT = e.timeStamp;
  };
  const up = (e: React.PointerEvent) => {
    if (dragTop === null) return;
    const s = start.current;
    const moved = Math.abs(e.clientY - s.y);
    const v = (e.clientY - s.y) / Math.max(1, e.timeStamp - s.t);
    setDragTop(null);
    if (moved < 6) return onSnap(snap === "full" ? "peek" : "full"); // tap on handle toggles
    onSnap(snapFor(dragTop, v, vh()));
  };

  const top = dragTop ?? topFor(snap);
  return (
    <section className="sheet" style={{ transform: `translateY(${top}px)`, transition: dragTop === null ? undefined : "none" }}
      aria-hidden={snap === "hidden"}>
      <div className="sheet-grab" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <span className="grabber" />
        {header}
      </div>
      <div className="sheet-body" style={{ height: `calc(70vh - 128px)` }}>{children}</div>
    </section>
  );
}
