import { useState } from "react";
import { MediaPicker } from "../../media/MediaPicker";
import { Btn, Group, Row, Seg, Slider, Toggle } from "../../shell/ui";
import { uid, type SceneItem, type SceneState } from "../../store/session";
import type { ModeProps } from "../types";
import { ASSETS } from "./library";
import { PRESETS } from "./presets";
import { stageApi, useHits } from "./readout";
import { readability } from "../../three/optics";
import { metres } from "../../three/metres";

type Saved = { name: string; scene: SceneState };
const loadSaved = (): Saved[] => { try { return JSON.parse(localStorage.getItem("tfdemo-scene-presets") || "[]"); } catch { return []; } };

export function ScenePanel({ session, update, advanced, toast }: ModeProps) {
  const sc = session.scene;
  const set = (p: Partial<SceneState>) => update({ scene: { ...sc, ...p } });
  const sel = sc.items.find((i) => i.id === sc.sel);
  const patch = (p: Partial<SceneItem>) => sel && set({ items: sc.items.map((i) => (i.id === sel.id ? { ...i, ...p } : i)) });
  const [saved, setSaved] = useState(loadSaved);
  const hit = useHits()[sel?.kind === "projector" ? sel.id : ""], lux = { dark: 8, dim: 50, bright: 300 }[sc.lights ?? "dim"], held = hit && readability(hit.lux, lux);
  const cam = (v: NonNullable<SceneState["cam"]>["view"]) => set({ cam: { view: v, n: (sc.cam?.n ?? 0) + 1 } });

  return (
    <>
      <Group title="Camera" tip="Jump to a viewpoint. Drag to orbit, pinch to zoom, two fingers to pan.">
        <Seg value={sc.cam?.view ?? "audience"} onChange={cam} options={[{ id: "audience", label: "Audience" }, { id: "front", label: "Front" }, { id: "top", label: "Top" }, { id: "side", label: "Side" }]} />
        <div className="btns"><Btn onClick={() => cam("person")}>Stand in the crowd</Btn><Btn onClick={() => cam("projector")}>See from the projector</Btn></div>
        <div className="btns"><Btn kind="primary" onClick={async () => { if (await stageApi.save?.()) toast("Picture saved"); }}>Save a picture</Btn></div>
        <p className="note">Drag to orbit, pinch to zoom, two fingers to pan. Save a picture gives you a large image of this view for your project.</p>
      </Group>

      <Group title="Place and light" tip="Where your set-up stands, and how much light is in the room. The darker the room, the better a projection looks.">
        <Row label="Place"><select className="sel" value={sc.place ?? "drape"} onChange={(e) => set({ place: e.target.value as SceneState["place"] })}>
          <option value="drape">Venue with black drapes</option><option value="white">White-walled room</option><option value="brick">Brick room</option><option value="station">Ardee platform at night</option>
        </select></Row>
        <Row label="Room light"><Seg value={sc.lights ?? "dim"} onChange={(lights) => set({ lights })} options={[{ id: "dark", label: "Show dark" }, { id: "dim", label: "Dim" }, { id: "bright", label: "Lights up" }]} /></Row>
        <Toggle label="Haze" tip="Smoke-machine haze, so you can see the light beams." value={!sc.noHaze} onChange={(v) => set({ noHaze: !v })} />
        <Toggle label="Show sizes" tip="Tags each item with its real size, and each projector with its distance and picture size." value={!!sc.sizes} onChange={(sizes) => set({ sizes })} />
      </Group>

      {sel ? (
        <Group title={ASSETS.find((a) => a.kind === sel.kind)?.label}>
          {sel.kind === "projector" && <>
            <Row label="Throws" tip="My Map is everything on your Map, live. Pick a photo or video below to throw that instead."><Seg value={sel.mediaId ? "media" : sel.shows ?? (session.frames.surfaces.length ? "map" : "grid")} onChange={(v) => v !== "media" && patch({ shows: v as "map" | "grid", mediaId: undefined })} options={[{ id: "map", label: "My Map" }, { id: "grid", label: "Test grid" }, { id: "media", label: "Media" }]} /></Row>
            {hit && held && <p className={held.ok ? "ok-line" : "warn"}>{metres(hit.dist)} away · picture {metres(hit.w)} × {metres(hit.h)} · {held.word}</p>}
            {hit && <p className="note">About {Math.round(hit.lux / 10) * 10} lux, from the NEC's 2,600 lumens. Real pictures are usually a little dimmer.</p>}
            <Toggle label="Lamp on" value={!sel.off} onChange={(v) => patch({ off: !v })} />
            <Slider label="Tilt" tip="The NEC is only rated to tilt 10°. Tilting also leans the picture, so you'd straighten it on the Map." value={sel.tilt ?? 0} min={-10} max={30} step={1} onChange={(tilt) => patch({ tilt })} format={(v) => `${v}°${Math.abs(v) > 10 ? " (over the NEC's limit)" : ""}`} />
          </>}
          {sel.kind === "screen" && <Row label="Shows" tip="My Map is everything on your Map, live, as an LED wall would show it. Blank is a plain white screen for a projector to hit."><Seg value={sel.mediaId ? "media" : sel.shows === "map" ? "map" : "blank"} onChange={(v) => v !== "media" && patch({ shows: v === "map" ? "map" : undefined, mediaId: undefined })} options={[{ id: "map", label: "My Map" }, { id: "blank", label: "Blank" }, { id: "media", label: "Media" }]} /></Row>}
          {(sel.kind === "screen" || sel.kind === "frame") && !sel.mediaId && sel.shows !== "map" && <p className="note">Blank, so it acts as white card. A projector can throw onto it.</p>}
          {(sel.kind === "screen" || sel.kind === "frame" || sel.kind === "projector") && <MediaPicker value={sel.mediaId} onPick={(id) => patch({ mediaId: id })} toast={toast} />}
          <Slider tip="Rotates the selected item." label="Turn" value={(sel.rot * 180) / Math.PI} min={-180} max={180} step={5} onChange={(v) => patch({ rot: (v * Math.PI) / 180 })} format={(v) => `${Math.round(v)}°`} />
          {(advanced || sel.kind === "projector") && <>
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
          localStorage.setItem("tfdemo-scene-presets", JSON.stringify(next)); setSaved(next); toast(`Saved “${name}”`);
        }}>Save as my scene</Btn></div>
      </Group>
    </>
  );
}
