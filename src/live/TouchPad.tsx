import { Pic } from "../shell/Pic";
import { useEffect, useRef, useState } from "react";

export type Emit = (m: { type: "touch"; id: string; x: number; y: number; on: boolean } | { type: "hum"; v: number }) => void;
/** Keeps saying a finger is still down, so the light knows when a device has gone away. */
export const STILL = 500;
type Dot = { x: number; y: number };
/** Use as many fingers as you like, and the wall follows each one. At most 30 places a second for each. */
export function TouchPad({ emit, disabled, hint }: { emit: Emit; disabled?: boolean; hint: string }) {
  const down = useRef(new Map<number, Dot & { at: number }>()), [dots, setDots] = useState<[number, Dot][]>([]), say = useRef(emit); say.current = emit;
  const show = () => setDots([...down.current].map(([k, v]) => [k, { x: v.x, y: v.y }]));
  const at = (e: React.PointerEvent, first: boolean) => {
    if (disabled) return; const r = e.currentTarget.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)), was = down.current.get(e.pointerId);
    if (!first && !was) return; const due = first || e.timeStamp - was!.at > 33; down.current.set(e.pointerId, { x, y, at: due ? e.timeStamp : was!.at }); show(); if (due) emit({ type: "touch", id: `f${e.pointerId}`, x, y, on: true });
  };
  const up = (e: React.PointerEvent) => { const p = down.current.get(e.pointerId); if (!p) return; down.current.delete(e.pointerId); show(); emit({ type: "touch", id: `f${e.pointerId}`, x: p.x, y: p.y, on: false }); };
  useEffect(() => { const held = down.current, t = setInterval(() => held.forEach((p, k) => say.current({ type: "touch", id: `f${k}`, x: p.x, y: p.y, on: true })), STILL); return () => { clearInterval(t); held.forEach((p, k) => say.current({ type: "touch", id: `f${k}`, x: p.x, y: p.y, on: false })); }; }, []);
  return <div className="touch-pad" role="img" aria-label={`Touch pad. ${hint}: drag fingers here and the wall follows`} onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* let go already */ } at(e, true); }} onPointerMove={(e) => at(e, false)} onPointerUp={up} onPointerCancel={up}>
    {dots.map(([k, d]) => <i key={k} style={{ left: `${d.x * 100}%`, top: `${d.y * 100}%` }} />)}{!dots.length && <span><Pic id="touch" size={34} /><br />{hint}</span>}</div>;
}
