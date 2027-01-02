import { MediaPicker } from "../../media/MediaPicker";
import { useSyncExternalStore } from "react";
import { Btn, Group, NumberIn, Row, Seg, Slider, Toggle } from "../../shell/ui";
import { uid, type Effect, type EffectId, type FxShape, type FxState } from "../../store/session";
import type { ModeProps } from "../types";
import { EFFECTS, LOOKS, livebandPreset, makeEffect, RETIRED } from "./effects";
import { FavButton } from "./FxPicker";
import { Pic } from "../../shell/Pic";
import { micOn, onMic, startMic, stopMic } from "./audio";
import { isAway } from "../../store/db";
import { fontOf, FONTS } from "./fonts";
import { MOVES, STYLES } from "./textFx";
import { tap } from "./tempo";
import { DanceCamera } from "../../media/DanceCamera";
import { fillWords } from "../../live/band";

export function MicButton({ toast }: { toast: (m: string) => void }) {
  const on = useSyncExternalStore(onMic, micOn);
  if (isAway()) return null; // the mic that matters is on the show device
  return (
    <button className={`tap-btn ${on ? "on" : ""}`} onClick={async () => {
      if (on) { stopMic(); return toast("Mic off"); }
      const ok = await startMic();
      toast(ok ? "Listening — effects set to “Reacts to sound” now follow the band" : "Mic blocked — allow it in Settings › Safari › Microphone");
    }} aria-pressed={on} aria-label={on ? "Turn the mic off" : "Turn the mic on, so effects follow the band"}><Pic id="mic" size={18} /> {on ? "Mic on" : "Mic off"}</button>
  );
}

export function TapButton({ session, update }: ModeProps) {
  return (
    <button className="tap-btn" onClick={() => { const b = tap(); if (b && b >= 40 && b <= 240) update({ fx: { ...session.fx, bpm: b } }); }}>
      Tap {session.fx.bpm}
    </button>
  );
}

export function EffectRow({ e, i, n, advanced, toast, onChange, onRemove, onMove }: {
  e: Effect; i: number; n: number; advanced: boolean; toast: (m: string) => void; onChange: (p: Partial<Effect>) => void; onRemove: () => void; onMove: (d: number) => void;
}) {
  return (
    <div className="fx-effect">
      <div className="fx-effect-head">
        <label className="swatch" style={{ background: e.color }} aria-label="Colour"><input type="color" value={e.color} onChange={(ev) => onChange({ color: ev.target.value })} /></label>
        <select className="sel" value={e.id} onChange={(ev) => onChange({ id: ev.target.value as EffectId, text: ev.target.value === "text" ? e.text ?? "Your text" : e.text })}>
          {[...new Set(EFFECTS.map((x) => x.group))].map((g) => (
            <optgroup key={g} label={g}>{EFFECTS.filter((x) => x.group === g && (!RETIRED.has(x.id) || x.id === e.id)).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>
          ))}
        </select>
        {advanced && <><button className="icon-btn" disabled={i === 0} onClick={() => onMove(-1)} aria-label="Move up">↑</button><button className="icon-btn" disabled={i === n - 1} onClick={() => onMove(1)} aria-label="Move down">↓</button></>}
        {e.id !== "media" && <FavButton id={e.id} />}
        <button className="icon-btn" onClick={onRemove} aria-label="Remove effect">✕</button>
      </div>
      {e.id === "media" && <MediaPicker value={e.mediaId} onPick={(id) => onChange({ mediaId: id })} toast={toast} />}
      {e.id === "text" && <Row label="Text"><input className="name-in" value={e.text ?? ""} onChange={(ev) => onChange({ text: ev.target.value })} /></Row>}
      {e.id === "text" && <div className="chip-grid tiny" role="group" aria-label="Add from the Band page">{[["{names}", "＋ Their names"], ["{date}", "＋ The date"], ["{countdown}", "＋ Break clock"]].map(([w, l]) => <button key={w} className="chip" onClick={() => onChange({ text: !e.text?.trim() || e.text === "Your text" ? w : `${e.text.trimEnd()} ${w}` })}>{l}</button>)}</div>}
      {e.id === "dance" && <DanceCamera />}
      {e.id === "burst" && <p className="note">Turn the mic on to hear the kick drum. Set where the drummer is in the menu, under <b>Band</b>.</p>}
      {e.id === "text" && <>
        <div className="grid-label">How the words move</div>
        <div className="chip-grid tiny">{MOVES.map((m) => <button key={m.id} className={`chip ${(e.move ?? "scroll") === m.id ? "on" : ""}`} aria-pressed={(e.move ?? "scroll") === m.id} onClick={() => onChange({ move: m.id })}>{m.label}</button>)}</div>
        <div className="grid-label">Fill</div>
        <div className="chip-grid tiny">{STYLES.map((m) => <button key={m.id} className={`chip ${(e.style ?? "glow") === m.id ? "on" : ""}`} aria-pressed={(e.style ?? "glow") === m.id} onClick={() => onChange({ style: m.id })}>{m.label}</button>)}</div>
        <Slider label="Text size" tip="Words are fitted to the shape first. Scrolling words are smaller so they can pass through." value={e.textSize ?? 1} min={0.3} max={2} step={0.05} onChange={(v) => onChange({ textSize: v })} format={(v) => `${Math.round(v * 100)}%`} />
        {!advanced && <Slider label="Speed" tip="How fast the words move compared with the beat." value={e.speed} min={0.25} max={4} step={0.25} onChange={(v) => onChange({ speed: v })} format={(v) => `×${v}`} />}
        <div className="grid-label">Font</div>
        <div className="font-grid" role="radiogroup" aria-label="Font">
          {FONTS.map((f) => <button key={f.id} role="radio" aria-checked={fontOf(e.font).id === f.id} className={`font-chip ${fontOf(e.font).id === f.id ? "on" : ""}`} onClick={() => onChange({ font: f.id })}>
            <span style={{ fontFamily: f.family, fontWeight: f.weight, fontSize: 20 * f.size }}>{fillWords(e.text ?? "").trim().slice(0, 24) || "Your words"}</span><small>{f.label}</small></button>)}
        </div>
      </>}
      <Slider label="Strength" tip="How strong this effect is." value={e.intensity} min={0} max={1} onChange={(v) => onChange({ intensity: v })} format={(v) => `${Math.round(v * 100)}%`} />
      <Toggle tip="Follows the band's volume through the phone mic. Tap Listen first." label="Reacts to sound" value={!!e.react} onChange={(v) => onChange({ react: v })} />
      {advanced && <Row label="Mix" tip="How this effect blends with the ones under it. Add and Screen brighten, Multiply darkens, Normal covers."><Seg value={e.blend ?? "screen"} onChange={(v) => onChange({ blend: v })} options={[{ id: "screen", label: "Screen" }, { id: "add", label: "Add" }, { id: "multiply", label: "Multiply" }, { id: "normal", label: "Normal" }]} /></Row>}
      {advanced && <Slider label="Speed" tip="How fast it moves compared with the beat (×2 = twice per beat)." value={e.speed} min={0.25} max={4} step={0.25} onChange={(v) => onChange({ speed: v })} format={(v) => `×${v}`} />}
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
      <Group title="Draw" tip="Select: tap a shape to edit it. Draw shape: tap points around something (an amp, the kit). Rectangle: drag a box.">
        <Seg value={fx.tool ?? "select"} onChange={(v) => set({ tool: v, draft: undefined, sel: v === "select" ? fx.sel : undefined })}
          options={[{ id: "select", label: "Select" }, { id: "draw", label: "Draw shape" }, { id: "rect", label: "Rectangle" }]} />
        <p className="note">Corners snap to nearby shapes, so you can trace the kit, amps and backdrop.</p>
        {fx.tool === "draw" && (fx.draft?.length ?? 0) >= 3 && <Btn kind="primary" onClick={() => set({ shapes: [...fx.shapes, { id: uid(), points: fx.draft!, effects: [makeEffect("wash")] }], draft: undefined, tool: "select" })}>Finish shape</Btn>}
      </Group>

      {sel ? (<>
        <Group title={`Shape ${fx.shapes.indexOf(sel) + 1} · looks`} tip="One-tap stacks of effects for moments in a song. You can tweak them afterwards.">
          <div className="chip-grid">
            {LOOKS.map((l) => <button key={l.name} className="chip" onClick={() => patchShape({ effects: l.effects() })}>{l.name}</button>)}
          </div>
          <p className="note">A look replaces this shape's effects with a ready-made stack. Tweak it below.</p>
        </Group>
        <Group title={`Shape ${fx.shapes.indexOf(sel) + 1} · effects`} tip="A shape can stack several effects; they mix on top of each other, top of the list first.">
          {sel.effects.map((e, i) => (
            <EffectRow key={i} e={e} i={i} n={sel.effects.length} advanced={advanced} toast={toast} onChange={(p) => patchFx(i, p)}
              onRemove={() => patchShape({ effects: sel.effects.filter((_, j) => j !== i) })}
              onMove={(d) => { const l = [...sel.effects]; [l[i], l[i + d]] = [l[i + d], l[i]]; patchShape({ effects: l }); }} />
          ))}
          <div className="btns">
            <Btn kind="primary" onClick={() => patchShape({ effects: [...sel.effects, makeEffect("pulse")] })}>＋ Add effect</Btn>
            <Btn onClick={() => { const d = { ...structuredClone(sel), id: uid(), points: sel.points.map((p) => ({ x: p.x + 0.03, y: p.y + 0.03 })) }; set({ shapes: [...fx.shapes, d], sel: d.id }); }}>Duplicate</Btn>
            <Btn kind="danger" onClick={() => set({ shapes: fx.shapes.filter((s) => s.id !== sel.id), sel: undefined })}>Delete shape</Btn>
          </div>
        </Group>
      </>) : (
        <p className="note">{fx.shapes.length ? "Tap a shape on the stage to change its effects." : "Draw a shape, or load the Live band preset."}</p>
      )}

      <Group title="Tempo" tip="Tap in time with the drummer to set the speed. Listen lets effects hear the band through the mic.">
        <div className="btns"><TapButton {...props} /><MicButton toast={toast} /></div>
        {advanced && <NumberIn label="BPM" value={fx.bpm} unit="BPM" onChange={(v) => set({ bpm: Math.min(240, Math.max(30, Math.round(v))) })} />}
        <p className="note">Tap along with the drummer — the effects lock to the beat. Listen uses the phone's mic so effects marked “Reacts to sound” follow the band's volume.</p>
      </Group>

      <Group title="Stage photo" tip="A photo of the stage to draw your shapes on top of.">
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
