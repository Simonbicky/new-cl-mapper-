import { MediaPicker } from "../../media/MediaPicker";
import { Btn, Group, NumberIn, Row, Seg, Slider } from "../../shell/ui";
import { uid, type Effect, type EffectId, type FxShape, type FxState } from "../../store/session";
import type { ModeProps } from "../types";
import { EFFECTS, livebandPreset, makeEffect } from "./effects";
import { tap } from "./tempo";

export function TapButton({ session, update }: ModeProps) {
  return (
    <button className="tap-btn" onClick={() => { const b = tap(); if (b && b >= 40 && b <= 240) update({ fx: { ...session.fx, bpm: b } }); }}>
      Tap · {session.fx.bpm} BPM
    </button>
  );
}

function EffectRow({ e, i, n, advanced, onChange, onRemove, onMove }: {
  e: Effect; i: number; n: number; advanced: boolean; onChange: (p: Partial<Effect>) => void; onRemove: () => void; onMove: (d: number) => void;
}) {
  return (
    <div className="fx-effect">
      <div className="fx-effect-head">
        <label className="swatch" style={{ background: e.color }} aria-label="Colour"><input type="color" value={e.color} onChange={(ev) => onChange({ color: ev.target.value })} /></label>
        <select className="sel" value={e.id} onChange={(ev) => onChange({ id: ev.target.value as EffectId, text: ev.target.value === "text" ? e.text ?? "VERTIGO" : e.text })}>
          {EFFECTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
        {advanced && <><button className="icon-btn" disabled={i === 0} onClick={() => onMove(-1)} aria-label="Move up">↑</button><button className="icon-btn" disabled={i === n - 1} onClick={() => onMove(1)} aria-label="Move down">↓</button></>}
        <button className="icon-btn" onClick={onRemove} aria-label="Remove effect">✕</button>
      </div>
      {e.id === "text" && <Row label="Text"><input className="name-in" value={e.text ?? ""} onChange={(ev) => onChange({ text: ev.target.value })} /></Row>}
      <Slider label="Strength" value={e.intensity} min={0} max={1} onChange={(v) => onChange({ intensity: v })} format={(v) => `${Math.round(v * 100)}%`} />
      {advanced && <Slider label="Speed" value={e.speed} min={0.25} max={4} step={0.25} onChange={(v) => onChange({ speed: v })} format={(v) => `×${v}`} />}
    </div>
  );
}

export function FxPanel(props: ModeProps) {
  const { session, update, advanced, toast } = props;
  const fx = session.fx;
  const set = (p: Partial<FxState>) => update({ fx: { ...fx, ...p } });
  const sel = fx.shapes.find((s) => s.id === fx.sel);
  const patchShape = (p: Partial<FxShape>) => sel && set({ shapes: fx.shapes.map((s) => (s.id === sel.id ? { ...s, ...p } : s)) });
  const patchFx = (i: number, p: Partial<Effect>) => sel && patchShape({ effects: sel.effects.map((e, j) => (j === i ? { ...e, ...p } : e)) });

  return (
    <>
      <Group title="Draw">
        <Seg value={fx.tool ?? "select"} onChange={(v) => set({ tool: v, draft: undefined, sel: v === "select" ? fx.sel : undefined })}
          options={[{ id: "select", label: "Select" }, { id: "draw", label: "Draw shape" }, { id: "rect", label: "Rectangle" }]} />
        <p className="note">Corners snap to nearby shapes, so you can trace the kit, amps and backdrop.</p>
        {fx.tool === "draw" && (fx.draft?.length ?? 0) >= 3 && <Btn kind="primary" onClick={() => set({ shapes: [...fx.shapes, { id: uid(), points: fx.draft!, effects: [makeEffect("wash")] }], draft: undefined, tool: "select" })}>Finish shape</Btn>}
      </Group>

      {sel ? (
        <Group title={`Shape ${fx.shapes.indexOf(sel) + 1} · effects`}>
          {sel.effects.map((e, i) => (
            <EffectRow key={i} e={e} i={i} n={sel.effects.length} advanced={advanced} onChange={(p) => patchFx(i, p)}
              onRemove={() => patchShape({ effects: sel.effects.filter((_, j) => j !== i) })}
              onMove={(d) => { const l = [...sel.effects]; [l[i], l[i + d]] = [l[i + d], l[i]]; patchShape({ effects: l }); }} />
          ))}
          <div className="btns">
            <Btn kind="primary" onClick={() => patchShape({ effects: [...sel.effects, makeEffect("pulse")] })}>＋ Add effect</Btn>
            <Btn onClick={() => { const d = { ...structuredClone(sel), id: uid(), points: sel.points.map((p) => ({ x: p.x + 0.03, y: p.y + 0.03 })) }; set({ shapes: [...fx.shapes, d], sel: d.id }); }}>Duplicate</Btn>
            <Btn kind="danger" onClick={() => set({ shapes: fx.shapes.filter((s) => s.id !== sel.id), sel: undefined })}>Delete shape</Btn>
          </div>
        </Group>
      ) : (
        <p className="note">{fx.shapes.length ? "Tap a shape on the stage to change its effects." : "Draw a shape, or load the Live band preset."}</p>
      )}

      <Group title="Tempo">
        <div className="btns"><TapButton {...props} /></div>
        {advanced && <NumberIn label="BPM" value={fx.bpm} unit="BPM" onChange={(v) => set({ bpm: Math.min(240, Math.max(30, Math.round(v))) })} />}
        <p className="note">Tap along with the drummer — the effects lock to the beat.</p>
      </Group>

      <Group title="Stage photo">
        <MediaPicker value={fx.backdropId} onPick={(id) => set({ backdropId: id })} accept="image/*,video/*" toast={toast} />
      </Group>

      <Group title="Presets">
        <div className="btns">
          <Btn onClick={() => { if (!fx.shapes.length || confirm("Replace your shapes with the Live band preset?")) set({ ...livebandPreset(), backdropId: fx.backdropId }); }}>Live band</Btn>
          <Btn onClick={() => { if (confirm("Clear every shape?")) set({ shapes: [], sel: undefined, draft: undefined }); }}>Clear</Btn>
        </div>
      </Group>
    </>
  );
}
