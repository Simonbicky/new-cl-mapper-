import { useState } from "react";
import { MediaPicker } from "../../media/MediaPicker";
import { Btn, Group, Row, Seg, Slider } from "../../shell/ui";
import { uid, type SceneItem, type SceneState } from "../../store/session";
import type { ModeProps } from "../types";
import { ASSETS } from "./library";
import { PRESETS } from "./presets";

type Saved = { name: string; scene: SceneState };
const loadSaved = (): Saved[] => { try { return JSON.parse(localStorage.getItem("tf-scene-presets") || "[]"); } catch { return []; } };

export function ScenePanel({ session, update, advanced, toast }: ModeProps) {
  const sc = session.scene;
  const set = (p: Partial<SceneState>) => update({ scene: { ...sc, ...p } });
  const sel = sc.items.find((i) => i.id === sc.sel);
  const patch = (p: Partial<SceneItem>) => sel && set({ items: sc.items.map((i) => (i.id === sel.id ? { ...i, ...p } : i)) });
  const [saved, setSaved] = useState(loadSaved);
  const cam = (v: NonNullable<SceneState["cam"]>["view"]) => set({ cam: { view: v, n: (sc.cam?.n ?? 0) + 1 } });

  return (
    <>
      <Group title="Camera" tip="Jump to a viewpoint. Drag to orbit, pinch to zoom, two fingers to pan.">
        <Seg value={sc.cam?.view ?? "audience"} onChange={cam} options={[{ id: "audience", label: "Audience" }, { id: "front", label: "Front" }, { id: "top", label: "Top" }, { id: "side", label: "Side" }]} />
        <p className="note">Drag to orbit, pinch to zoom, two fingers to pan.</p>
      </Group>

      {sel ? (
        <Group title={ASSETS.find((a) => a.kind === sel.kind)?.label}>
          {(sel.kind === "screen" || sel.kind === "frame") && <MediaPicker value={sel.mediaId} onPick={(id) => patch({ mediaId: id })} toast={toast} />}
          <Slider tip="Rotates the selected item." label="Turn" value={(sel.rot * 180) / Math.PI} min={-180} max={180} step={5} onChange={(v) => patch({ rot: (v * Math.PI) / 180 })} format={(v) => `${Math.round(v)}°`} />
          {advanced && <>
            <Slider label="Size" tip="Makes the selected item bigger or smaller." value={sel.scale} min={0.25} max={3} step={0.05} onChange={(v) => patch({ scale: v })} format={(v) => `${Math.round(v * 100)}%`} />
            <Slider label="Height" tip="Lifts the item off the floor — for hanging screens or raising a frame." value={sel.y ?? 0} min={0} max={4} step={0.05} unit=" m" onChange={(v) => patch({ y: v })} />
          </>}
          <div className="btns">
            <Btn onClick={() => { const d = { ...sel, id: uid(), x: sel.x + 0.4 }; set({ items: [...sc.items, d], sel: d.id }); }}>Duplicate</Btn>
            <Btn kind="danger" onClick={() => set({ items: sc.items.filter((i) => i.id !== sel.id), sel: undefined })}>Delete</Btn>
            <Btn onClick={() => set({ sel: undefined })}>Done</Btn>
          </div>
        </Group>
      ) : (
        <Group title="Add to the scene" tip="Pick an item, then tap the floor or the stage to place it. Tap an item in the scene to edit it.">
          <div className="chip-grid">
            {ASSETS.map((a) => (
              <button key={a.kind} className={`chip ${sc.add === a.kind ? "on" : ""}`} onClick={() => set({ add: sc.add === a.kind ? undefined : a.kind })}>{a.label}</button>
            ))}
          </div>
          <p className="note">{sc.add ? "Now tap the floor (or the stage) to place it." : "Pick an item, then tap where it goes. Tap an item in the scene to edit it."}</p>
        </Group>
      )}

      <Group title="Presets" tip="Ready-made rooms to start from. Save as my scene keeps your own.">
        <div className="btns">
          {Object.entries(PRESETS).map(([id, p]) => (
            <Btn key={id} onClick={() => { if (!sc.items.length || confirm(`Replace the scene with ${p.label}?`)) set({ ...p.scene(), cam: { view: "audience", n: (sc.cam?.n ?? 0) + 1 } }); }}>{p.label}</Btn>
          ))}
          <Btn onClick={() => { if (confirm("Clear the scene?")) set({ items: [], sel: undefined, preset: "blank" }); }}>Blank</Btn>
        </div>
        {saved.length > 0 && <Row label="My scenes">
          <select className="sel" value="" onChange={(e) => { const s = saved[+e.target.value]; if (s) set({ ...structuredClone(s.scene), sel: undefined }); }}>
            <option value="">Open…</option>{saved.map((s, i) => <option key={i} value={i}>{s.name}</option>)}
          </select>
        </Row>}
        <div className="btns"><Btn onClick={() => {
          const name = prompt("Name this scene", "My stage"); if (!name) return;
          const next = [...saved.filter((s) => s.name !== name), { name, scene: { ...sc, sel: undefined, add: undefined } }];
          localStorage.setItem("tf-scene-presets", JSON.stringify(next)); setSaved(next); toast(`Saved “${name}”`);
        }}>Save as my scene</Btn></div>
      </Group>
    </>
  );
}
