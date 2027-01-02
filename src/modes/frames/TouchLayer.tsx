import { useEffect, useRef } from "react";
import { send } from "../../live/bus";

/** In Perform: the picture notices every finger on it. Places come from the picture itself, so flips and turns don't matter. */
export function TouchLayer() {
  const down = useRef(new Map<number, { x: number; y: number }>());
  const at = (e: React.PointerEvent) => { const el = e.currentTarget as HTMLElement, n = e.nativeEvent, p = { x: n.offsetX / el.clientWidth, y: n.offsetY / el.clientHeight }; down.current.set(e.pointerId, p); send({ type: "touch", id: `w${e.pointerId}`, ...p, on: true }); };
  const up = (e: React.PointerEvent) => { const p = down.current.get(e.pointerId); if (p) { down.current.delete(e.pointerId); send({ type: "touch", id: `w${e.pointerId}`, ...p, on: false }); } };
  useEffect(() => { const held = down.current, t = setInterval(() => held.forEach((p, k) => send({ type: "touch", id: `w${k}`, ...p, on: true })), 500); return () => { clearInterval(t); held.forEach((p, k) => send({ type: "touch", id: `w${k}`, ...p, on: false })); }; }, []);
  return <div className="touch-layer" data-touch onPointerDown={at} onPointerMove={(e) => { if (down.current.has(e.pointerId)) at(e); }} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} />;
}
