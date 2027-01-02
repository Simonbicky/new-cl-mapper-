import { useSyncExternalStore } from "react";
import { facingNow, isPhone, onWebcam, pickCamera, setFacing, setMirror, startWebcam, webcam, type Facing } from "../../media/webcam";
import { isAway } from "../../store/db";
import { isBackground } from "../../media/library";
import { MediaPicker } from "../../media/MediaPicker";
import { Btn, Group, Row, Seg, Slider, Toggle } from "../../shell/ui";
import type { FramesState } from "../../store/session";
import type { ModeProps } from "../types";

type Bg = NonNullable<FramesState["bg"]>;

export function BackgroundGroup({ session, update, toast, closeSheet }: ModeProps) {
  const f = session.frames, bg: Bg = f.bg ?? { kind: "none" };
  const set = (p: Partial<Bg>) => update({ frames: { ...f, bg: { ...bg, ...p } } });
  const ready = !isAway() && (bg.kind === "camera" || (bg.kind === "photo" && !!bg.photoId)), cam = useSyncExternalStore(onWebcam, webcam);
  return (
    <Group title="Behind your shapes" tip=" None keeps it black for projecting. Camera shows what this device's camera (a laptop's webcam, or a phone's) sees right now. Photo lets you design over a picture of the place.">
      <Seg value={bg.kind} onChange={(kind) => set({ kind, taps: undefined })} options={[{ id: "none", label: "None" }, { id: "photo", label: "Photo" }, { id: "camera", label: "Camera" }]} />
      {bg.kind === "camera" && <>
        {isPhone() && <Row label="Which camera"><Seg value={cam.pick ? ("" as Facing) : facingNow()} onChange={setFacing} options={[{ id: "user", label: "Front" }, { id: "environment", label: "Back" }]} /></Row>}
        {cam.cams.length > (isPhone() ? 2 : 0) && <Row label="Camera"><select className="sel" aria-label="Camera" value={cam.id ?? ""} onChange={(e) => pickCamera(e.target.value)}>{cam.cams.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Row>}
        <Toggle label="Mirror" tip="Flips the picture left to right. Leave it off when the camera points at the wall you're projecting on." value={cam.mirror} onChange={setMirror} />
        {cam.status === "error" && <><p className="warn">{cam.message}</p><div className="btns"><Btn onClick={() => startWebcam()}>Try again</Btn></div></>}
        <p className="note">Live from this device's camera. Nothing is recorded or sent anywhere.</p>
      </>}
      {ready && <>
        <Toggle label="Band in front" tip="A preview of how it will look on the night. The app finds the people in your picture and puts them back in front of the projection, so it looks like it's on the backdrop behind them. It finds people and what they're holding by itself. On a real gig the projector does also land on the band: this is only for the preview." value={!!bg.front} onChange={(front) => set({ front, ...(front && bg.dim === undefined ? { dim: 0.45 } : {}) })} />
        {bg.front && <>
          <div className="btns"><Btn kind="primary" onClick={() => { update({ frames: { ...f, fronting: true, sel: undefined, selCorner: undefined, selCell: undefined, selMask: undefined } }); closeSheet?.(); }}>Bring something forward</Btn>{!!bg.taps?.length && <Btn onClick={() => set({ taps: bg.taps!.slice(0, -1) })}>Undo last</Btn>}</div>
          <p className="note">People come forward by themselves. For the drums, amps or mic stands, tap the button, then tap each one.</p>
          <Slider label="Dim the room" tip="Turns the lights down in the picture, so the projection shows up as it would in a dark venue." value={bg.dim ?? 0} min={0} max={1} onChange={(dim) => set({ dim })} format={(v) => `${Math.round(v * 100)}%`} />
        </>}
      {bg.kind === "photo" && <MediaPicker backdrop value={bg.photoId} onPick={(photoId) => set({ photoId, taps: undefined, ...(isBackground(photoId) ? { inPerform: true } : {}) })} accept="image/*,video/*" toast={toast} />}
      {(bg.kind === "camera" || (bg.kind === "photo" && bg.photoId)) && <Row label="Fit" tip="Fill covers the stage and trims the edges. Fit shows the whole picture (Camera Snap uses this, so its shapes sit exactly on the photo)."><Seg value={bg.fit ?? "fill"} onChange={(fit) => set({ fit })} options={[{ id: "fit", label: "Fit" }, { id: "fill", label: "Fill" }]} /></Row>}
      </>}
      {bg.kind !== "none" && <Toggle label="Show in Perform" value={!!bg.inPerform} onChange={(inPerform) => set({ inPerform })}
        tip="Off: the background is only there while you design, and Perform projects black around your shapes. On: it's part of the show — good for recording a demo video." />}
    </Group>
  );
}
