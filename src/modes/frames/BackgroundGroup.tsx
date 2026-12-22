import { MediaPicker } from "../../media/MediaPicker";
import { Group, Row, Seg, Toggle } from "../../shell/ui";
import type { FramesState } from "../../store/session";
import type { ModeProps } from "../types";
import { BG_SCENES, loadSavedScenes } from "./background";

type Bg = NonNullable<FramesState["bg"]>;

export function BackgroundGroup({ session, update, toast }: ModeProps) {
  const f = session.frames, bg: Bg = f.bg ?? { kind: "none" };
  const set = (p: Partial<Bg>) => update({ frames: { ...f, bg: { ...bg, ...p } } });
  const saved = loadSavedScenes();
  return (
    <Group title="Background" tip="What sits behind your shapes. None keeps it black for projecting. Photo or 3D scene lets you design over a picture of the place, or one of your Scene-tab stages and rooms.">
      <Seg value={bg.kind} onChange={(kind) => set({ kind, scene: bg.scene ?? "mine" })} options={[{ id: "none", label: "None" }, { id: "photo", label: "Photo" }, { id: "scene", label: "3D scene" }]} />
      {bg.kind === "photo" && <MediaPicker value={bg.photoId} onPick={(photoId) => set({ photoId })} accept="image/*,video/*" toast={toast} />}
      {bg.kind === "photo" && bg.photoId && <Row label="Fit" tip="Fill covers the stage and trims the edges. Fit shows the whole picture (Camera Snap uses this, so its shapes sit exactly on the photo)."><Seg value={bg.fit ?? "fill"} onChange={(fit) => set({ fit })} options={[{ id: "fit", label: "Fit" }, { id: "fill", label: "Fill" }]} /></Row>}
      {bg.kind === "scene" && <>
        <Row label="Scene" tip="My scene is whatever you've built in the Scene tab (under More). The others are ready-made rooms and stages.">
          <select className="sel" value={bg.scene ?? "mine"} onChange={(e) => set({ scene: e.target.value })}>
            {BG_SCENES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            {saved.map((s) => <option key={s.name} value={`saved:${s.name}`}>{s.name}</option>)}
          </select>
        </Row>
        <Row label="View"><Seg value={bg.view ?? "audience"} onChange={(view) => set({ view })} options={[{ id: "audience", label: "Audience" }, { id: "front", label: "Front" }, { id: "side", label: "Side" }, { id: "top", label: "Top" }]} /></Row>
      </>}
      {bg.kind !== "none" && <Toggle label="Show in Perform" value={!!bg.inPerform} onChange={(inPerform) => set({ inPerform })}
        tip="Off: the background is only there while you design, and Perform projects black around your shapes. On: it's part of the show — good for recording a demo video." />}
    </Group>
  );
}
