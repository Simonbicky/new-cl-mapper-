import { useRef, useState } from "react";

/** Draw here and light follows on the wall. At most 30 places a second. */
export function TouchPad({ onTouch, disabled }: { onTouch: (x: number, y: number) => void; disabled?: boolean }) {
  const last = useRef(0), [dot, setDot] = useState<{ x: number; y: number } | null>(null);
  const at = (e: React.PointerEvent, first: boolean) => {
    if (disabled) return;
    const r = e.currentTarget.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)); setDot({ x, y });
    if (!first && e.timeStamp - last.current < 33) return; last.current = e.timeStamp; onTouch(x, y);
  };
  return <div className="touch-pad" role="img" aria-label="Touch pad. Drag a finger here and light follows on the wall" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); at(e, true); }} onPointerMove={(e) => { if (e.buttons || e.pointerType !== "mouse") at(e, false); }} onPointerUp={() => setDot(null)} onPointerCancel={() => setDot(null)}>
    {dot ? <i style={{ left: `${dot.x * 100}%`, top: `${dot.y * 100}%` }} /> : <span>👆 Touch here</span>}</div>;
}
