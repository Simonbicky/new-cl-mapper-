// The drummer, on the stage: the shade that keeps light off them, the solo spotlight, and the ring for saying where they are.
import { useRef } from "react";
import type { Band } from "../../store/session";
import { breakLeft, KIT } from "../../live/band";

const pc = (v: number) => `${(v * 100).toFixed(2)}%`;
/** Solo: a warm spot on the drummer and everything else turned down. Otherwise a soft dark patch. */
export function lightCss(b: Band | undefined): string | undefined {
  const k = b?.kit ?? KIT, at = `ellipse ${pc(k.w / 2)} ${pc(k.h / 2)} at ${pc(k.x)} ${pc(k.y)}`;
  if (b?.solo) return `radial-gradient(${at}, rgba(255,238,208,.92) 0%, rgba(255,226,180,.85) 70%, rgba(0,0,0,.78) 112%)`;
  const a = b?.dark ?? 0.95;
  return b?.shield ? `radial-gradient(${at}, rgba(0,0,0,${a}) 0%, rgba(0,0,0,${a}) 72%, rgba(0,0,0,0) 108%)` : undefined;
}
export function DrummerLight({ b }: { b?: Band }) {
  const background = b && breakLeft(b) !== null ? undefined : lightCss(b); // nobody is at the kit, and it would cover the clock
  return background ? <div className="drummer-light" data-solo={!!b?.solo} style={{ background }} /> : null;
}

const clamp = (v: number, a: number, z: number) => Math.min(z, Math.max(a, v));
export function KitRing({ b, W, H, onChange, onDone }: { b: Band; W: number; H: number; onChange: (p: Partial<Band>) => void; onDone: () => void }) {
  const k = b.kit ?? KIT, drag = useRef<{ x: number; y: number; k: typeof KIT; size: boolean } | null>(null);
  const down = (size: boolean) => (e: React.PointerEvent) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, k, size }; };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return; e.stopPropagation();
    const dx = (e.clientX - d.x) / W, dy = (e.clientY - d.y) / H;
    onChange({ kit: d.size ? { ...d.k, w: clamp(d.k.w + dx * 2, 0.06, 1), h: clamp(d.k.h - dy * 2, 0.08, 1.2) } : { ...d.k, x: clamp(d.k.x + dx, 0, 1), y: clamp(d.k.y + dy, 0, 1.1) } });
  };
  const on = { onPointerMove: move, onPointerUp: () => { drag.current = null; }, onPointerCancel: () => { drag.current = null; } };
  const cx = k.x * W, cy = k.y * H, rx = (k.w * W) / 2, ry = (k.h * H) / 2, hx = cx + rx * 0.707, hy = cy - ry * 0.707;
  return (
    <>
      <svg className="kit-ring" width={W} height={H}>
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} className="body" onPointerDown={down(false)} {...on} />
        <text x={cx} y={clamp(cy, 20, H - 90)}>🥁</text>
        <g onPointerDown={down(true)} {...on}><circle cx={hx} cy={hy} r={24} className="hit" /><circle cx={hx} cy={hy} r={10} className="dot" /></g>
      </svg>
      <button className="view-tag tap" onPointerDown={(e) => e.stopPropagation()} onClick={onDone}>Drag the ring onto the drummer · drag the dot to size it · <b>Done</b></button>
    </>
  );
}
