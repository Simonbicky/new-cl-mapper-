// Camera Snap: photograph a real frame, find its four corners, and fit a shape to them.
import { pictureSize } from "../../live/projector";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Seg } from "../../shell/ui";
import { WebcamShot } from "../../media/WebcamShot";
import { isPhone } from "../../media/webcam";
import { addMedia, isAway } from "../../store/db";
import type { FramesState, Pt, Quad, Surface } from "../../store/session";
import { detectFrames, grayFrom, type Gray } from "./detect";
import { apply, homography } from "./homography";
import { makeMesh } from "./mesh";
import { makeSurface } from "./model";
import { setCorners, UNIT } from "./warp";

type Photo = { canvas: HTMLCanvasElement; url: string; w: number; h: number; gray: Gray };
const START: Quad = [{ x: 0.25, y: 0.25 }, { x: 0.75, y: 0.25 }, { x: 0.75, y: 0.75 }, { x: 0.25, y: 0.75 }];
const WHOLE: Quad = [{ x: 0.06, y: 0.06 }, { x: 0.94, y: 0.06 }, { x: 0.94, y: 0.94 }, { x: 0.06, y: 0.94 }];

async function readPhoto(file: File): Promise<Photo> {
  const url = URL.createObjectURL(file), im = new Image();
  try { await new Promise((ok, bad) => { im.onload = ok; im.onerror = bad; im.src = url; }); } finally { URL.revokeObjectURL(url); }
  const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }), x = canvas.getContext("2d")!;
  x.drawImage(im, 0, 0, w, h);
  return { canvas, w, h, url: canvas.toDataURL("image/jpeg", 0.85), gray: grayFrom(x.getImageData(0, 0, w, h).data, w, h) };
}

/** Photo (0–1) → stage (0–1): the whole photo fitted inside the stage, or measured from the projector's lit area. */
export function photoToStage(pw: number, ph: number, W: number, H: number, lit?: Quad): ((p: Pt) => Pt) | null {
  if (lit) { const h = homography(lit, UNIT); return h && ((p) => apply(h, p)); }
  const k = Math.min(W / pw, H / ph), w = (pw * k) / W, h = (ph * k) / H;
  return (p) => ({ x: (1 - w) / 2 + p.x * w, y: (1 - h) / 2 + p.y * h });
}

export function CameraSnap({ f, set, toast, onClose }: { f: FramesState; set: (p: Partial<FramesState>) => void; toast: (m: string) => void; onClose: (added: boolean) => void }) {
  const cam = useRef<HTMLInputElement>(null), lib = useRef<HTMLInputElement>(null), area = useRef<HTMLDivElement>(null);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [busy, setBusy] = useState(false);
  const [webcam, setWebcam] = useState(false);
  const [guesses, setGuesses] = useState<Quad[]>([]);
  const [gi, setGi] = useState(0);
  const [q, setQ] = useState<Quad>(START);
  const [lit, setLit] = useState<Quad>(WHOLE);
  const [mode, setMode] = useState<"photo" | "lit">(isAway() ? "lit" : "photo");
  const [step, setStep] = useState<"lit" | "frame">("frame");
  const [done, setDone] = useState<Quad[]>([]);
  const [drag, setDrag] = useState<{ i: number; dx: number; dy: number } | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const down = useRef<Pt | null>(null);
  const target = useMemo(() => f.surfaces.find((s) => s.id === f.sel && !s.locked), []); // the shape chosen when Snap was opened
  const [fitTo, setFitTo] = useState<"new" | "sel">("new");

  useEffect(() => {
    if (!area.current) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(area.current); return () => ro.disconnect();
  }, []);

  const find = (p: Photo, tap?: Pt) => {
    const g = detectFrames(p.gray, tap);
    setGuesses(g); setGi(0);
    if (g.length) setQ(g[0]);
    else if (tap) setQ(START.map((c) => ({ x: Math.min(0.98, Math.max(0.02, tap.x + (c.x - 0.5) * 0.5)), y: Math.min(0.98, Math.max(0.02, tap.y + (c.y - 0.5) * 0.5)) })) as Quad);
    else setQ(START);
  };
  const load = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try { const p = await readPhoto(file); setPhoto(p); setDone([]); setLit(WHOLE); setStep(mode === "lit" ? "lit" : "frame"); find(p); }
    catch { toast("Couldn't open that photo. Try taking another."); }
    setBusy(false);
  };

  const k = photo ? Math.min(box.w / photo.w, box.h / photo.h) : 0, vw = photo ? photo.w * k : 0, vh = photo ? photo.h * k : 0;
  const cur = step === "lit" ? lit : q, setCur = step === "lit" ? setLit : setQ;
  const at = (e: React.PointerEvent): Pt => { const r = e.currentTarget.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
  const ok = !!homography(UNIT, cur);

  const press = (e: React.PointerEvent) => {
    const p = at(e); e.currentTarget.setPointerCapture(e.pointerId);
    let i = -1, best = 34;
    cur.forEach((c, n) => { const d = Math.hypot((c.x - p.x) * vw, (c.y - p.y) * vh); if (d < best) { best = d; i = n; } });
    if (i >= 0) setDrag({ i, dx: cur[i].x - p.x, dy: cur[i].y - p.y }); else down.current = p;
  };
  const move = (e: React.PointerEvent) => {
    if (!drag) return;
    const p = at(e), c = { x: Math.min(1, Math.max(0, p.x + drag.dx)), y: Math.min(1, Math.max(0, p.y + drag.dy)) };
    setCur(cur.map((o, n) => (n === drag.i ? c : o)) as Quad);
  };
  const lift = (e: React.PointerEvent) => {
    const p = at(e), d = down.current;
    if (!drag && d && photo && step === "frame" && Math.hypot((p.x - d.x) * vw, (p.y - d.y) * vh) < 10) find(photo, p); // a tap picks the frame under it
    setDrag(null); down.current = null;
  };

  const use = async (more: boolean) => {
    if (!photo) return;
    const map = photoToStage(photo.w, photo.h, pictureSize().W, pictureSize().H, mode === "lit" ? lit : undefined);
    if (!map || !ok) return toast("Those corners cross over. Drag them back into a frame shape.");
    const corners = q.map(map) as Quad;
    let next: Partial<FramesState>;
    if (fitTo === "sel" && target && !done.length) {
      const s = f.surfaces.find((x) => x.id === target.id);
      if (!s) return;
      const fitted: Surface = s.mesh ? { ...s, corners, mesh: makeMesh(corners, s.mesh.cols + 1) } : setCorners(s, corners);
      next = { surfaces: f.surfaces.map((x) => (x.id === s.id ? fitted : x)), sel: s.id };
    } else {
      const s = makeSurface("rect", corners, `Snapped frame ${f.surfaces.length + 1}`);
      next = { surfaces: [...f.surfaces, s], sel: s.id, selCell: undefined, selMask: undefined, selCorner: undefined };
    }
    if (mode === "photo" && !done.length) {
      // keep the photo behind the shapes while lining up; Perform stays black
      try {
        const blob = await new Promise<Blob | null>((r) => photo.canvas.toBlob(r, "image/jpeg", 0.85));
        if (blob) next.bg = { ...f.bg, kind: "photo", photoId: (await addMedia(new File([blob], "Snap photo.jpg", { type: "image/jpeg" }))).id, fit: "fit", inPerform: false };
      } catch { toast("The shape is in, but the photo couldn't be kept (the phone may be out of storage)."); }
    } else if (mode === "lit" && f.bg?.kind === "photo") next.bg = { ...f.bg, kind: "none" };
    set(next);
    if (!more) { toast("Fitted ✓ Drag any corner to fine-tune"); return onClose(true); }
    setDone([...done, q]); setGuesses([]); setFitTo("new");
    toast("Added ✓ Now tap the next frame in the photo");
  };

  const px = (c: Quad) => c.map((p) => `${p.x * vw},${p.y * vh}`).join(" ");
  // a magnified view of the corner under the finger
  const zoom = drag && photo && (() => { const c = cur[drag.i], Z = 3, R = 55; return { c, Z, R, left: c.x < 0.5 && c.y < 0.35 }; })();

  return createPortal(
    <div className="snapcam" onPointerDown={(e) => e.stopPropagation()}>
      <header>
        <b>Camera Snap</b>
        <button className="icon-btn" aria-label="Close Camera Snap" onClick={() => onClose(done.length > 0)}>✕</button>
      </header>
      <p className="snap-help">{!photo ? "Take a photo of your real frame, straight on if you can, with all four corners in the picture."
        : step === "lit" ? "Drag the blue dots to the corners of the projector's lit picture on the wall."
        : guesses.length ? "Is this your frame? Drag a dot to correct it, or tap a different frame." : done.length ? "Tap the next frame in the photo." : "Couldn't find the frame by itself. Tap the middle of it, or drag the dots to its corners."}</p>
      <div className="snap-area" ref={area}>
        {photo && vw > 0 && (
          <div className="snap-photo" style={{ width: vw, height: vh }} onPointerDown={press} onPointerMove={move} onPointerUp={lift} onPointerCancel={() => setDrag(null)}>
            <img src={photo.url} alt="Your photo" draggable={false} />
            <svg width={vw} height={vh}>
              {done.map((d, i) => <polygon key={i} className="done" points={px(d)} />)}
              {mode === "lit" && step === "frame" && <polygon className="lit" points={px(lit)} />}
              <polygon className={step === "lit" ? "lit on" : "on"} points={px(cur)} />
              {cur.map((c, i) => <circle key={i} className={step === "lit" ? "lit" : ""} cx={c.x * vw} cy={c.y * vh} r={9} />)}
            </svg>
            {zoom && <div className="loupe" style={{ [zoom.left ? "right" : "left"]: 8, backgroundImage: `url(${photo.url})`, backgroundSize: `${vw * zoom.Z}px ${vh * zoom.Z}px`, backgroundPosition: `${zoom.R - zoom.c.x * vw * zoom.Z}px ${zoom.R - zoom.c.y * vh * zoom.Z}px` }} />}
          </div>
        )}
        {!photo && (
          <div className="snap-start">
            <button className="btn primary big" disabled={busy} onClick={() => (isPhone() ? cam.current?.click() : setWebcam(true))}>{busy ? "Looking for corners…" : "Take a photo"}</button>
            <button className="btn" disabled={busy} onClick={() => lib.current?.click()}>Choose a photo</button>
          </div>
        )}
      </div>
      {photo && <footer>
        {!done.length && <div className="snap-mode">
          {!isAway() && <Seg value={mode} onChange={(m) => { setMode(m); setStep(m === "lit" ? "lit" : "frame"); }} options={[{ id: "photo", label: "Match the photo" }, { id: "lit", label: "Projector is on" }]} />}
          <small>{mode === "photo" ? "The photo stays behind your shapes while you line up. Best when it's taken from beside the projector." : "More accurate: the projector's lit picture must be in the photo, on the same flat wall as the frame."}</small>
        </div>}
        {step === "lit" ? <div className="snap-btns"><button className="btn" onClick={() => setPhoto(null)}>Retake</button><button className="btn primary" disabled={!ok} onClick={() => setStep("frame")}>Next: the frame</button></div> : <>
          {target && !done.length && <Seg value={fitTo} onChange={setFitTo} options={[{ id: "new", label: "New shape" }, { id: "sel", label: `Move ${target.name}` }]} />}
          <div className="snap-btns">
            <button className="btn" onClick={() => setPhoto(null)}>Retake</button>
            {guesses.length > 1 && <button className="btn" onClick={() => { const n = (gi + 1) % guesses.length; setGi(n); setQ(guesses[n]); }}>Next guess</button>}
            <button className="btn" onClick={() => use(true)}>Use + another</button>
            <button className="btn primary" onClick={() => use(false)}>Use it</button>
          </div>
        </>}
      </footer>}
      {webcam && <WebcamShot title="Photograph your frame" mirror={false} onPhoto={load} onClose={() => setWebcam(false)} />}
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { load(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={lib} type="file" accept="image/*" hidden onChange={(e) => { load(e.target.files?.[0]); e.target.value = ""; }} />
    </div>, document.body);
}
