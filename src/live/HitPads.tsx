import { PADS, type PadId } from "./pads";

/** Big buttons that act while they're held. Each finger keeps its own button, so two can be held at once. */
export function HitPads({ hit, solo, onSolo, disabled }: { hit: (id: PadId, on: boolean) => void; solo: boolean; onSolo: () => void; disabled?: boolean }) {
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
      <button className={`hit-pad ${solo ? "on" : ""}`} aria-pressed={solo} disabled={disabled} onClick={onSolo}><i aria-hidden>🔦</i>Drum solo<small>{solo ? "On. Tap to end" : "On / off"}</small></button>
    </div>
  );
}
export function EnergyFader({ value, onChange, disabled }: { value: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <div className="energy">
      <input type="range" aria-label="Energy" min={0} max={1} step={0.01} disabled={disabled} value={value} onChange={(e) => onChange(+e.target.value)} />
      <div><button disabled={disabled} onClick={() => onChange(0.1)}>First dance</button><button disabled={disabled} onClick={() => onChange(0.5)}>Normal</button><button disabled={disabled} onClick={() => onChange(1)}>Last song</button></div>
    </div>
  );
}
