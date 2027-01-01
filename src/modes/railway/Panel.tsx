import { useEffect, useMemo, useRef, useState } from "react";
import { bakeGhost } from "../../media/bakeGhost";
import { live, LIVE_ID } from "../../media/live";
import { LiveSettingsPanel, MediaPicker } from "../../media/MediaPicker";
import { WebcamShot } from "../../media/WebcamShot";
import { isPhone } from "../../media/webcam";
import { readable } from "../../media/readable";
import { libUrl } from "../../media/library";
import { makePhotoGhost } from "../../media/photoGhost";
import { Btn, Group, Row, Seg, Slider, Toggle } from "../../shell/ui";
import { addMedia } from "../../store/db";
import { download } from "../../store/exchange";
import { uid, type Passenger, type RailwayState, type Spot } from "../../store/session";
import type { ModeProps } from "../types";
import { ACTION_LABELS, bodyPrompt, geminiPrompt, type Action } from "./gemini";
import { changeStation, isArdee, spotsFor, STATIONS } from "./platform";

const SPOT_FOR: Record<Action, Spot> = { walk: "walk", wave: "door", bench: "bench", tip: "edge" };

async function copy(text: string) { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }

export function RailwayPanel({ session, update, advanced, toast }: ModeProps) {
  const r = session.railway;
  const set = (p: Partial<RailwayState>) => update({ railway: { ...session.railway, ...p } });
  const SPOTS = spotsFor(r.backdropId);
  const sel = r.passengers.find((p) => p.id === r.sel);
  const patch = (p: Partial<Passenger>) => sel && set({ passengers: r.passengers.map((x) => (x.id === sel.id ? { ...x, ...p } : x)) });
  const [selfie, setSelfie] = useState<File | null>(null);
  const [webcam, setWebcam] = useState(false);
  const [busy, setBusy] = useState<{ f: number; label: string } | null>(null);
  const shot = useRef<HTMLInputElement>(null), file = useRef<HTMLInputElement>(null), back = useRef<HTMLInputElement>(null);
  const selfieUrl = useMemo(() => (selfie ? URL.createObjectURL(selfie) : null), [selfie]);
  useEffect(() => () => { if (selfieUrl) URL.revokeObjectURL(selfieUrl); }, [selfieUrl]);

  const addPassenger = (mediaId: string, spot: Spot) => {
    const s = SPOTS[spot];
    const p: Passenger = { id: uid(), mediaId, spot, x: s.x, feet: s.feet, scale: s.scale, flip: true };
    set({ passengers: [...session.railway.passengers, p], sel: p.id });
  };
  const canSend = isPhone() && !!navigator.canShare; // a laptop has no share sheet with Gemini in it
  const sendToGemini = async () => {
    if (!selfie) return;
    const copied = await copy(bodyPrompt());
    try {
      if (navigator.canShare?.({ files: [selfie] })) { await navigator.share({ files: [selfie] }); toast(copied ? "Ask 1 copied — pick Gemini, then paste it in with your selfie" : "Pick Gemini and attach your selfie"); return; }
    } catch { /* closed the share sheet */ return; }
    toast(copied ? "Ask 1 copied — open Gemini, attach your selfie and paste" : "Open Gemini and attach your selfie");
  };
  const bringBack = async (file?: File) => {
    if (!file) return;
    setBusy({ f: 0, label: "Making your ghost…" });
    try {
      const baked = await bakeGhost(file, "sepia", (f) => setBusy({ f, label: "Making your ghost…" }));
      const m = await addMedia(baked);
      addPassenger(m.id, SPOT_FOR[r.action]);
      toast("You're on the platform");
    } catch (e) { toast(e instanceof Error ? e.message : "Couldn't use that video."); }
    finally { setBusy(null); }
  };
  const instant = async () => {
    if (!selfie) return;
    setBusy({ f: 0, label: "Making an instant ghost…" });
    try {
      const clip = await makePhotoGhost(selfie, live.settings.look === "natural" ? "sepia" : live.settings.look, (f, label) => setBusy({ f, label }));
      const m = await addMedia(clip);
      addPassenger(m.id, "door");
    } catch (e) { toast(e instanceof Error ? e.message : "Couldn't make the ghost."); }
    finally { setBusy(null); }
  };

  return (
    <>
      <Group title="Station" tip="What your ghosts appear in front of. Straight on: a flat platform drawn for side-view ghosts. Real photo: the actual Ardee station, seen at an angle.">
        <div className="chip-grid stations">
          {STATIONS.map((x) => <button key={x.label} className={`chip ${r.showBackdrop && r.backdropId === x.id ? "on" : ""}`} aria-pressed={r.showBackdrop && r.backdropId === x.id} onClick={() => set(changeStation(r, x.id))}>
            {x.id && <img src={libUrl(x.id)!.url} alt="" />}{x.label}</button>)}
        </div>
        {isArdee(r.backdropId) && <p className="note">Based on <a href="https://www.geograph.org.uk/photo/3023061" target="_blank" rel="noreferrer">Ardee station (1974)</a> © Albert Bridge, <a href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noreferrer">CC BY-SA 2.0</a>. Edited. Credit it in your video.</p>}
        <Toggle label="Show the station" value={r.showBackdrop} onChange={(v) => set({ showBackdrop: v })}
          tip="On: ghosts at the station, for the pitch. Off: ghosts only, on black — what the phone under the pane in your box should play." />
        <details className="more"><summary>Use your own photo</summary><MediaPicker value={r.backdropId} onPick={(id) => set(changeStation(r, id))} accept="image/*" toast={toast} /></details>
      </Group>

      <Group title="Become a 1920s passenger" tip="Take a selfie — just your face is fine. Gemini dresses you as a 1920s passenger with a full body, then turns that picture into a video. Bring the video back and you appear at the old Ardee station as a ghost.">
        <div className="steps">
          <div className={`step ${selfie ? "done" : ""}`}>
            <b>1</b><span>Take a selfie<small>Just your face is fine</small></span>
            <Btn kind={selfie ? undefined : "primary"} onClick={() => (isPhone() ? shot.current?.click() : setWebcam(true))}>{selfie ? "Retake" : "Camera"}</Btn>
          </div>
          <div className="btns"><Btn onClick={() => file.current?.click()}>Use a photo you already have</Btn></div>
          {selfieUrl && <img className="selfie" src={selfieUrl} alt="Your selfie" />}
          <Row label="What you do" tip="The movement Gemini gives your ghost. It also picks where you stand on the platform.">
            <select className="sel" value={r.action} onChange={(e) => set({ action: e.target.value as Action })}>
              {Object.entries(ACTION_LABELS).map(([id, l]) => <option key={id} value={id}>{l}</option>)}
            </select>
          </Row>
          <div className="step">
            <b>2</b><span>Gemini: make the body<small>{canSend ? "Send copies ask 1 and opens the share sheet: pick Gemini, then paste" : "Copy ask 1 and save your selfie, then paste and attach both in Gemini"}</small></span>
            {canSend && <Btn kind="primary" onClick={sendToGemini} disabled={!selfie}>Send</Btn>}
          </div>
          <div className="btns">
            <Btn kind={canSend ? undefined : "primary"} onClick={async () => toast((await copy(bodyPrompt())) ? "Ask 1 copied. Paste it in Gemini with your selfie" : "Couldn't copy. Turn on Advanced to see the text and copy it by hand")}>Copy ask 1</Btn>
            {selfie && <Btn onClick={() => { download(selfie, "My selfie.jpg"); toast("Selfie saved to your downloads"); }}>Save my selfie</Btn>}
          </div>
          <div className="step">
            <b>3</b><span>Gemini: make it move<small>When the picture appears, paste ask 2 in the same chat and choose Video</small></span>
            <Btn onClick={async () => toast((await copy(geminiPrompt(r.action))) ? "Ask 2 copied — paste it in Gemini" : "Couldn't copy. Turn on Advanced to see the text and copy it by hand")}>Copy ask 2</Btn>
          </div>
          <div className="step">
            <b>4</b><span>Bring the video back<small>Save it in Gemini, then pick it here</small></span>
            <Btn kind="primary" onClick={() => back.current?.click()}>Upload</Btn>
          </div>
        </div>
        {advanced && <details className="prompts"><summary>See the two asks</summary><p>{bodyPrompt()}</p><p>{geminiPrompt(r.action)}</p></details>}
        <div className="btns"><Btn onClick={instant} disabled={!selfie}>No signal? Instant ghost from the selfie</Btn></div>
      </Group>

      <Group title="Be on the platform live" tip="Your camera cuts you out of the room and puts you on the platform as a ghost, moving as you move. Nothing is recorded. It needs the internet the first time.">
        <p className="note">Your camera puts you on the platform right now, moving as you move. A plain wall behind you works best.</p>
        <div className="btns"><Btn kind="primary" onClick={() => { const on = r.passengers.find((p) => p.mediaId === LIVE_ID); if (on) set({ sel: on.id }); else addPassenger(LIVE_ID, "door"); }}>📹 Appear live</Btn></div>
      </Group>

      {sel?.mediaId === LIVE_ID && <Group title="Live camera"><LiveSettingsPanel /></Group>}

      {sel && (
        <Group title="This passenger" tip="Drag them on the stage to move them. Their feet should sit on the platform.">
          <Row label="Stand"><Seg value={sel.spot} onChange={(v) => patch({ spot: v, x: SPOTS[v].x, feet: SPOTS[v].feet, scale: SPOTS[v].scale })}
            options={(Object.keys(SPOTS) as Spot[]).map((k) => ({ id: k, label: SPOTS[k].label.split(" ").slice(-1)[0] }))} /></Row>
          <Slider label="Size" value={sel.scale} min={0.15} max={1} onChange={(v) => patch({ scale: v })} format={(v) => `${Math.round(v * 100)}%`} tip="How tall they stand against the station." />
          {advanced && <Toggle label="Flip in the box" value={sel.flip} onChange={(v) => patch({ flip: v })} tip="When showing ghosts only for the box, flip so the reflection appears the right way up." />}
          <div className="btns"><Btn kind="danger" onClick={() => set({ passengers: r.passengers.filter((p) => p.id !== sel.id), sel: undefined })}>Remove</Btn></div>
        </Group>
      )}

      <Group title="Add a ghost from the library" tip="Put any ghost clip you already have (porter, bench lady…) on the platform.">
        <MediaPicker value={undefined} onPick={(id) => id && addPassenger(id, "walk")} accept="video/*,image/*" ghostsOnly toast={toast} />
      </Group>

      {webcam && <WebcamShot title="Take your selfie" onPhoto={setSelfie} onClose={() => setWebcam(false)} />}
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) readable(f).then(setSelfie, (x) => toast(x.message)); e.target.value = ""; }} />
      <input ref={shot} type="file" accept="image/*" capture="user" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setSelfie(f); e.target.value = ""; }} />
      <input ref={back} type="file" accept="video/*" hidden onChange={(e) => { bringBack(e.target.files?.[0]); e.target.value = ""; }} />
      {busy && (
        <div className="making" role="status"><div className="making-card"><b>{busy.label}</b><div className="bar"><span style={{ width: `${Math.round(busy.f * 100)}%` }} /></div><small>Keep the app open.</small></div></div>
      )}
    </>
  );
}
