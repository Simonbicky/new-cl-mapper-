import type { FramesState } from "../store/session";
import { EFFECTS } from "../modes/fx/effects";
import { STEPS, stepFx, topEffect } from "../modes/frames/fxStep";
import { Icon } from "./Toolbar";

/** Arrows above the toolbar for trying one effect after another on the chosen shape. */
export function FxStepper({ f, busy, onChange, onOpen }: { f: FramesState; busy: boolean; onChange: (f: FramesState) => void; onOpen: () => void }) {
  const e = topEffect(f);
  if (!e) return null;
  const at = STEPS.indexOf(e.id);
  return (
    <div className={`fx-step ${busy ? "busy" : ""}`} role="group" aria-label="Change effect">
      <button aria-label="Previous effect" onClick={() => onChange(stepFx(f, -1))}><Icon id="nudge-up" /></button>
      <button className="name" aria-label="Effect settings" onClick={onOpen}><b aria-live="polite">{EFFECTS.find((x) => x.id === e.id)?.label}</b>{at >= 0 && <small>{at + 1} of {STEPS.length}</small>}</button>
      <button aria-label="Next effect" onClick={() => onChange(stepFx(f, 1))}><Icon id="nudge-down" /></button>
    </div>
  );
}
