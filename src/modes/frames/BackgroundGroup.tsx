import { useSyncExternalStore } from "react";
import { facingNow, isPhone, onWebcam, pickCamera, setFacing, setMirror, startWebcam, webcam, type Facing } from "../../media/webcam";
import { isBackground } from "../../media/library";
import { MediaPicker } from "../../media/MediaPicker";
import { Btn, Group, Row, Seg, Toggle } from "../../shell/ui";
import type { FramesState } from "../../store/session";
import type { ModeProps } from "../types";
import { BG_SCENES, loadSavedScenes } from "./background";

type Bg = NonNullable<FramesState["bg"]>;

export function BackgroundGroup({ session, update, toast }: ModeProps) {
  const f = session.frames, bg: Bg = f.bg ?? { kind: "none" };
  const set = (p: Partial<Bg>) => update({ frames: { ...f, bg: { ...bg, ...p } } });
  const saved = loadSavedScenes(), cam = useSyncExternalStore(onWebcam, webcam);
  return (
    <Group title="Background" tip="What sits behind your shapes. None keeps it black for projecting. Camera shows what this device's camera (a laptop's webcam, or a phone's) sees right now. Photo or 3D scene lets you design over a picture of the place, or one of your 3D scene stages and rooms.">
      <Seg value={bg.kind} onChange={(kind) => set({ kind, scene: bg.scene ?? "mine" })} options={[{ id: "none", label: "None" }, { id: "photo", label: "Photo" }, { id: "camera", label: "Camera" }, { id: "scene", label: "3D scene" }]} />
      {bg.kind === "camera" && <>
        {isPhone() && <Row label="Which camera"><Seg value={cam.pick ? ("" as Facing) : facingNow()} onChange={setFacing} options={[{ id: "user", label: "Front" }, { id: "environment", label: "Back" }]} /></Row>}
        {cam.cams.length > (isPhone() ? 2 : 0) && <Row label="Camera"><select className="sel" aria-label="Camera" value={cam.id ?? ""} onChange={(e) => pickCamera(e.target.value)}>{cam.cams.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Row>}
        <Toggle label="Mirror" tip="Flips the picture left to right. Leave it off when the camera points at the wall you're projecting on." value={cam.mirror} onChange={setMirror} />
        {cam.status === "error" && <><p className="warn">{cam.message}</p><div className="btns"><Btn onClick={() => startWebcam()}>Try again</Btn></div></>}
        <p className="note">Live from this device's camera. Nothing is recorded or sent anywhere.</p>
      </>}
      {bg.kind === "photo" && <MediaPicker value={bg.photoId} onPick={(photoId) => set({ photoId, ...(isBackground(photoId) ? { inPerform: true } : {}) })} accept="image/*,video/*" toast={toast} />}
      {(bg.kind === "camera" || (bg.kind === "photo" && bg.photoId)) && <Row label="Fit" tip="Fill covers the stage and trims the edges. Fit shows the whole picture (Camera Snap uses this, so its shapes sit exactly on the photo)."><Seg value={bg.fit ?? "fill"} onChange={(fit) => set({ fit })} options={[{ id: "fit", label: "Fit" }, { id: "fill", label: "Fill" }]} /></Row>}
      {bg.kind === "scene" && <>
        <Row label="Scene" tip="My scene is whatever you've built in the 3D scene part of the app. The others are ready-made rooms and stages.">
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
