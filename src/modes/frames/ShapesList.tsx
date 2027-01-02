import { useRef, useState } from "react";
import type { FramesState, Surface } from "../../store/session";
import { Pic } from "../../shell/Pic";
import { ShapeIcon } from "./Editors";
import { layersOf, moveLayer, nameLayer, patchLayer, type Layer } from "./layers";
import { frontOf, SOLIDS } from "./solids";

const icon = (l: Layer) => { const s = l.parts.length > 1 && SOLIDS.find((x) => l.name.startsWith(x.label)); return s ? <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden><path d={s.icon} /></svg> : <ShapeIcon id={l.parts[0].outline ? "chevron" : l.parts[0].kind} size={20} />; };

/** Every shape in the show: pick one that's hard to reach, hide it, lock it, rename it, or drag it in front of another. */
export function ShapesList({ f, set }: { f: FramesState; set: (p: Partial<FramesState>) => void }) {
  const list = layersOf(f.surfaces), sel = f.surfaces.find((s) => s.id === f.sel), on = sel && (sel.box ?? sel.id);
  const [drag, setDrag] = useState<{ key: string; to: number; dy: number } | null>(null), [naming, setNaming] = useState<string | null>(null), box = useRef<HTMLDivElement>(null);
  const change = (surfaces: Surface[]) => set({ surfaces });
  const pick = (l: Layer) => set({ sel: l.parts.length > 1 ? frontOf(l.parts).id : l.parts[0].id, selCorner: undefined, selMask: undefined, selCell: l.parts[0].cells?.[0]?.id });
  const grab = (e: React.PointerEvent, l: Layer, from: number) => {
    e.preventDefault(); const el = e.currentTarget as HTMLElement, y = e.clientY, h = (box.current!.firstElementChild as HTMLElement).offsetHeight + 6; el.setPointerCapture(e.pointerId);
    let to = from;
    const move = (ev: PointerEvent) => { const dy = ev.clientY - y; to = Math.max(0, Math.min(list.length - 1, from + Math.round(dy / h))); setDrag({ key: l.key, to, dy }); };
    const end = (ev: PointerEvent) => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", end); el.removeEventListener("pointercancel", end); setDrag(null); if (ev.type === "pointerup" && to !== from) change(moveLayer(f.surfaces, l.key, to)); };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); setDrag({ key: l.key, to, dy: 0 });
  };
  if (!list.length) return <p className="note">No shapes yet. Tap Add to make one.</p>;
  const at = drag ? list.findIndex((l) => l.key === drag.key) : -1;
  return (
    <div className="layers" ref={box} role="list" aria-label="Shapes, front first">
      {list.map((l, i) => {
        const lifted = drag?.key === l.key, shift = !drag || lifted ? 0 : i > at && i <= drag.to ? -1 : i < at && i >= drag.to ? 1 : 0;
        return (
          <div key={l.key} role="listitem" className={`layer ${on === l.key ? "on" : ""} ${l.hidden ? "off" : ""} ${lifted ? "lifted" : ""}`} style={{ transform: lifted ? `translateY(${drag!.dy}px)` : shift ? `translateY(calc(${shift * 100}% + ${shift * 6}px))` : undefined }}>
            <button className="layer-grip" aria-label={`Move ${l.name}: drag, or use the up and down arrow keys`} onPointerDown={(e) => grab(e, l, i)} onKeyDown={(e) => { const d = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0; if (d) { e.preventDefault(); e.stopPropagation(); change(moveLayer(f.surfaces, l.key, i + d)); } }}><Pic id="grip" /></button>
            {naming === l.key ? <input className="name-in" aria-label="Shape name" autoFocus onFocus={(e) => e.target.select()} defaultValue={l.name} onBlur={(e) => { setNaming(null); const n = e.target.value.trim(); if (n && n !== l.name) change(nameLayer(f.surfaces, l, n)); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
              : <button className="layer-name" aria-pressed={on === l.key} onClick={() => (on === l.key ? setNaming(l.key) : pick(l))}>{icon(l)}<span>{l.name}</span></button>}
            <button className="layer-btn" aria-label={`${l.hidden ? "Show" : "Hide"} ${l.name}`} aria-pressed={l.hidden} onClick={() => change(patchLayer(f.surfaces, l.key, { hidden: l.hidden ? undefined : true }))}><Pic id={l.hidden ? "hidden" : "eye"} /></button>
            <button className={`layer-btn ${l.locked ? "lit" : ""}`} aria-label={`${l.locked ? "Unlock" : "Lock"} ${l.name}`} aria-pressed={l.locked} onClick={() => change(patchLayer(f.surfaces, l.key, { locked: !l.locked }))}><Pic id={l.locked ? "lock" : "open"} /></button>
          </div>);
      })}
    </div>
  );
}
