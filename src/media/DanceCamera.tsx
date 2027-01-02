import { useSyncExternalStore } from "react";
import { Btn, Row, Seg, Toggle } from "../shell/ui";
import { isAway } from "../store/db";
import { facingNow, isPhone, onWebcam, pickCamera, setFacing, setMirror, startWebcam, webcam, type Facing } from "./webcam";

/** Which camera watches the dancefloor. */
export function DanceCamera() {
  const cam = useSyncExternalStore(onWebcam, webcam);
  if (isAway()) return <p className="note">The camera is on the show device, so set it up there.</p>;
  return (
    <>
      {cam.status === "on" ? <p className="ok-line">✓ Camera on. Movement glows, standing still fades.</p> : cam.status === "starting" ? <p className="note">{cam.message}</p>
        : <>{cam.message && <p className="warn">{cam.message}</p>}<div className="btns"><Btn kind="primary" onClick={() => startWebcam()}>Start the camera</Btn></div></>}
      {isPhone() && <Row label="Which camera"><Seg value={cam.pick ? ("" as Facing) : facingNow()} onChange={setFacing} options={[{ id: "user", label: "Front" }, { id: "environment", label: "Back" }]} /></Row>}
      {cam.cams.length > (isPhone() ? 2 : 1) && <Row label="Camera"><select className="sel" aria-label="Camera" value={cam.id ?? ""} onChange={(e) => pickCamera(e.target.value)}>{cam.cams.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Row>}
      <Toggle label="Mirror" tip="On: dancers see themselves the right way round, like a mirror." value={cam.mirror} onChange={setMirror} />
      <p className="note">Point the camera at the dancers, not at the projection. Nothing is recorded or sent anywhere.</p>
    </>
  );
}
