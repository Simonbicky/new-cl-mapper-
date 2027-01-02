import { Pic } from "../shell/Pic";
import { comfort } from "./sensory";
import type { Sensory } from "../store/session";

const ROWS = [["bright", "sun", "Brightness", "Dim", "Bright"], ["pace", "move", "Movement", "Still", "Faster"], ["sound", "note", "Soft notes", "Off", "Louder"]] as const;
/** The three things people most often need to change, and a way out of all of it. */
export function Comfort({ s, onChange, onQuiet, disabled }: { s: Sensory | undefined; onChange: (p: Partial<Sensory>) => void; /** Left out where All quiet already has its own place. */ onQuiet?: (on: boolean) => void; disabled?: boolean }) {
  const c = comfort(s ?? {});
  return (
    <div className="comfort">
      {ROWS.map(([k, icon, name, lo, hi]) => <label key={k}><span><i><Pic id={icon} /></i>{name}</span><input type="range" aria-label={name} disabled={disabled} min={0} max={1} step={0.02} value={c[k]} onChange={(e) => onChange({ [k]: +e.target.value })} /><small>{lo}</small><small>{hi}</small></label>)}
      {onQuiet && <button className={`quiet-btn ${s?.quiet ? "on" : ""}`} aria-pressed={!!s?.quiet} disabled={disabled} onClick={() => onQuiet(!s?.quiet)}>{s?.quiet ? "Bring it back" : "All quiet"}</button>}
    </div>
  );
}
