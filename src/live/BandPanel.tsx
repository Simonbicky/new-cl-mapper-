// Everything for a live wedding band in one place.
import { useState, useSyncExternalStore } from "react";
import { MediaPicker } from "../media/MediaPicker";
import { DanceCamera } from "../media/DanceCamera";
import { MicButton, TapButton } from "../modes/fx/Panel";
import { micOn, onKick, onMic } from "../modes/fx/audio";
import { makeEffect } from "../modes/fx/effects";
import { makeSurface, rect } from "../modes/frames/model";
import { Btn, Group, NumberIn, Row, Slider, Toggle } from "../shell/ui";
import type { Band, Effect, Session } from "../store/session";
import { backdropOf, breakLeft, C1, C2, clock, names } from "./band";
import { useSecond } from "./BandRemote";
import { EnergyFader, HitPads } from "./HitPads";
import type { Live } from "./useLive";

/** Show effects on the chosen shape, or the biggest, or a new one filling the picture. Shapes split into windows are left alone. */
export function putOnBackdrop(s: Session, effects: Effect[]): { change: Partial<Session>; name: string } {
  const f = s.frames, whole = f.surfaces.filter((x) => !x.cells), to = whole.find((x) => x.id === f.sel) ?? backdropOf(whole);
  const shape = { ...(to ?? makeSurface("rect", rect(0.04, 0.05, 0.92, 0.9), "Backdrop")), content: { kind: "effects" as const, effects }, mediaId: undefined };
  return { name: shape.name, change: { mode: "frames", frames: { ...f, sel: shape.id, selCorner: undefined, selCell: undefined, selMask: undefined, surfaces: to ? f.surfaces.map((x) => (x.id === to.id ? shape : x)) : [...f.surfaces, shape] } } };
}
export const BAND_LOOKS = {
  names: () => [makeEffect("petals", "#ff9fb8", { intensity: 0.7, speed: 0.5 }), makeEffect("text", "#fff3d6", { text: "{names}", font: "script", move: "still" })],
  burst: () => [makeEffect("burst", "#f5b04c")],
  dance: () => [makeEffect("dance", "#4aa8ff")],
};

let lastKick = 0;
const kickSubs = (f: () => void) => onKick(() => { lastKick = performance.now(); f(); setTimeout(f, 160); });
const MicLight = () => { const lit = useSyncExternalStore(kickSubs, () => performance.now() - lastKick < 150); return <span className={`kick-light ${lit ? "on" : ""}`}>Kick</span>; };

export function BandPanel({ session, update, live, advanced, toast, close, pads = true }: { /** Off where the pads are already on screen. */ pads?: boolean; session: Session; update: (p: Partial<Session>) => void; live: Live; advanced: boolean; toast: (m: string) => void; close: () => void }) {
  const b: Band = session.band ?? {}, set = (p: Partial<Band>) => update({ band: { ...b, ...p } });
  const mic = useSyncExternalStore(onMic, micOn), left = breakLeft(b), [mins, setMins] = useState(20);
  useSecond(!!b.breakEnd);
  const put = (k: keyof typeof BAND_LOOKS) => { const r = putOnBackdrop(session, BAND_LOOKS[k]()); update(r.change); toast(`On “${r.name}” now. Undo puts back what it had.`); };
  const photos = b.photos ?? [];
  return (
    <>
      {pads && <Group title="Play along" tip="Hit pads throw something big over whatever is showing, only where your shapes are. On a laptop, keys 1 to 5 are the pads and 6 is the solo light. They are on the phone remote too, and MIDI can play them.">
        <HitPads hit={live.pad} solo={!!b.solo} onSolo={() => live.setBand({ solo: !b.solo })} />
        <div className="grid-label">Energy</div>
        <EnergyFader value={b.energy ?? 0.5} onChange={(energy) => live.setBand({ energy })} />
        <p className="note">Speed, brightness and colour together, for the whole show. Effects that land on the beat stay on it.</p>
      </Group>}

      <Group title="This wedding" tip="Fill this in once per wedding. Any text with {names} or {date} in it changes everywhere, cues included.">
        <Row label="First name"><input className="name-in" aria-label="First name" placeholder="Aoife" value={b.a ?? ""} onChange={(e) => set({ a: e.target.value })} /></Row>
        <Row label="Second name"><input className="name-in" aria-label="Second name" placeholder="Seán" value={b.b ?? ""} onChange={(e) => set({ b: e.target.value })} /></Row>
        <Row label="Date"><input className="name-in" aria-label="Date" placeholder="14 February 2027" value={b.date ?? ""} onChange={(e) => set({ date: e.target.value })} /></Row>
        <Row label="Their colours">{([["c1", C1], ["c2", C2]] as const).map(([k, d], i) => <label key={k} className="swatch" style={{ background: b[k] ?? d }}><input type="color" aria-label={`Colour ${i + 1}`} value={b[k] ?? d} onChange={(e) => set({ [k]: e.target.value, tint: true })} /></label>)}</Row>
        <Toggle label="Use them on every effect" value={!!b.tint} onChange={(tint) => set({ tint })} />
        <div className="btns"><Btn kind="primary" onClick={() => put("names")}>Put “{names(b)}” on the backdrop</Btn></div>
      </Group>

      <Group title="Drummer" tip="Say where the drummer is once, after lining up your shapes. The burst comes from there, the shield keeps light off them, and the solo light picks them out.">
        <div className="btns"><Btn kind="primary" onClick={() => { update({ band: { ...b, placing: true }, frames: { ...session.frames, sel: undefined, selCorner: undefined, selCell: undefined, selMask: undefined } }); close(); }}>{b.kit ? "Move the drummer" : "Show where the drummer is"}</Btn><Btn onClick={() => put("burst")}>Drum burst on the backdrop</Btn></div>
        <Toggle label="Keep light off them" tip="A soft dark patch over the drummer, so they aren't dazzled and don't wear the picture." value={!!b.shield} onChange={(shield) => live.setBand({ shield })} />
        {b.shield && <Slider label="How dark" value={b.dark ?? 0.95} min={0.3} max={1} step={0.05} onChange={(dark) => set({ dark })} format={(v) => `${Math.round(v * 100)}%`} />}
        <div className="btns"><MicButton toast={toast} />{mic ? <MicLight /> : <TapButton session={session} update={update} advanced={advanced} perform={false} toast={toast} setFocusRight={() => {}} openSheet={() => {}} />}</div>
        {mic ? <Slider label="Kick sensitivity" tip="Turn it up if kicks are missed, down if the bass or the room sets it off. The Kick light shows what it hears." value={b.sense ?? 0.5} min={0} max={1} step={0.05} onChange={(sense) => set({ sense })} format={(v) => `${Math.round(v * 100)}%`} />
          : <p className="note">With the mic off, the burst goes by the tempo: tap along with the drummer. A drum trigger or backing track can also send Drum hit by MIDI (Output › MIDI).</p>}
      </Group>

      <Group title="Dancefloor" tip="The camera turns whoever is dancing into light on the backdrop. The more they move, the brighter they glow.">
        <div className="btns"><Btn kind="primary" onClick={() => put("dance")}>Dancefloor on the backdrop</Btn></div>
        {session.frames.surfaces.some((s) => s.content?.effects?.some((e) => e.id === "dance")) && <DanceCamera />}
      </Group>

      <Group title="Break" tip="Their photos, their names and a clock, on your biggest shape. The other shapes go dark. Ending the break brings the show back as it was.">
        {left !== null ? <div className="count-row"><span>{left ? <>Back in <b>{clock(left)}</b></> : "Time's up"}</span><Btn kind="primary" onClick={() => live.rest(null)}>End the break</Btn></div>
          : <><NumberIn label="Minutes" value={mins} unit="min" onChange={(v) => setMins(Math.min(120, Math.max(1, Math.round(v))))} /><div className="btns"><Btn kind="primary" disabled={!session.frames.surfaces.length} onClick={() => live.rest(mins)}>Start a {mins} minute break</Btn></div></>}
        <div className="grid-label">Photos {photos.length ? `(${photos.length}, 8 seconds each)` : "(optional)"}</div>
        {photos.length > 0 && <div className="btns"><Btn onClick={() => set({ photos: undefined })}>Take them all off</Btn></div>}
        <MediaPicker accept="image/*,video/*" toast={toast} onPick={(id) => { if (!id) return; const on = photos.includes(id); set({ photos: on ? photos.filter((x) => x !== id) : [...photos, id] }); toast(on ? "Taken off the break screen" : "Added to the break screen"); }} />
      </Group>
    </>
  );
}
