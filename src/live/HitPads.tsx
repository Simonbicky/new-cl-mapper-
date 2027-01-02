import { PADS, type PadId } from "./pads";

/** Three big moments. Each finger keeps its own button, so two can be held at once. */
export function HitPads({ hit, disabled }: { hit: (id: PadId, on: boolean) => void; disabled?: boolean }) {
  return (
    <div className="hit-pads">
      {PADS.map((p) => (
        <button key={p.id} className="hit-pad" disabled={disabled}
          onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* let go already */ } hit(p.id, true); }}
          onPointerUp={() => hit(p.id, false)} onPointerCancel={() => hit(p.id, false)} onLostPointerCapture={() => hit(p.id, false)} onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); hit(p.id, true); } }} onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") hit(p.id, false); }} onBlur={() => hit(p.id, false)}>
          <i aria-hidden>{p.icon}</i>{p.label}<small>{p.hint}</small>
        </button>
      ))}
    </div>
  );
}
