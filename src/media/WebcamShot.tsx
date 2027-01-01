import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cameraMessage, drop, openCamera, type Cam, type Facing } from "./webcam";

/** Take a photo with a laptop's webcam. (Phones use their own camera app, which takes better pictures.) */
export function WebcamShot({ title, facing = "user", mirror = true, onPhoto, onClose }: { title: string; facing?: Facing; /** Show it like a mirror. The photo itself is never flipped. */ mirror?: boolean; onPhoto: (f: File) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [pick, setPick] = useState<string>();
  const [cam, setCam] = useState<{ cams: Cam[]; id?: string } | null>(null);
  const [error, setError] = useState("");
  const [tries, retry] = useState(0);
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    let on = true, mine: MediaStream | null = null;
    setError(""); setCam(null); setLeft(null);
    openCamera({ pick, facing }).then(async ({ stream, cams, id }) => {
      if (!on) return drop(stream);
      mine = stream;
      stream.getVideoTracks()[0].onended = () => { setError("The camera stopped. Try again."); setCam(null); };
      const v = video.current!; v.srcObject = stream;
      await v.play().catch(() => {});
      if (on) setCam({ cams, id });
    }, (e) => on && setError(cameraMessage((e as Error)?.name)));
    return () => { on = false; drop(mine); };
  }, [pick, tries]);

  const take = () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    const c = Object.assign(document.createElement("canvas"), { width: v.videoWidth, height: v.videoHeight });
    c.getContext("2d")!.drawImage(v, 0, 0);
    c.toBlob((b) => { if (b) { onPhoto(new File([b], "Webcam photo.jpg", { type: "image/jpeg" })); onClose(); } else setError("Couldn't save that photo. Try again."); }, "image/jpeg", 0.92);
  };
  useEffect(() => {
    if (left === null) return;
    if (left === 0) { setLeft(null); take(); return; }
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);

  return createPortal(
    <div className="snapcam" role="dialog" aria-label={title} onPointerDown={(e) => e.stopPropagation()}>
      <header><b>{title}</b><button className="icon-btn" aria-label="Close the camera" onClick={onClose}>✕</button></header>
      <div className="webcam-view">
        <video ref={video} muted playsInline style={{ transform: mirror ? "scaleX(-1)" : undefined, visibility: cam ? "visible" : "hidden" }} />
        {!!left && <span className="webcam-count" aria-live="assertive">{left}</span>}
        {!cam && <div className="webcam-wait">{error || "Starting camera…"}{error && <button className="btn primary" onClick={() => retry(tries + 1)}>Try again</button>}</div>}
      </div>
      <footer>
        {cam && cam.cams.length > 1 && <select className="sel" aria-label="Camera" value={cam.id ?? ""} onChange={(e) => setPick(e.target.value)}>{cam.cams.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
        <div className="snap-btns">
          {left === null ? <><button className="btn" disabled={!cam} onClick={() => setLeft(5)}>In 5 seconds</button><button className="btn primary" disabled={!cam} onClick={take}>Take photo</button></>
            : <button className="btn" onClick={() => setLeft(null)}>Cancel</button>}
        </div>
      </footer>
    </div>, document.body);
}
