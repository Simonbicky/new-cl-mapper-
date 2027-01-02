import { Btn, Group, Row, Seg, Slider, Toggle } from "../shell/ui";
import type { OutputSettings, Session } from "../store/session";
import { MidiGroup } from "./MidiGroup";
import { ProjectorPanel } from "./ProjectorPanel";
import { remoteLink } from "./remote";
import { isPhone } from "../media/webcam";
import { outputOf, type Live } from "./useLive";
import { stageAspect } from "./projector";
import { refit } from "../modes/frames/turn";
import { ExitFadeToggle } from "../shell/ExitPerform";


/** Everything about getting the picture out: projector, picture, remote and MIDI. */
export function OutputPanel({ session, update, live, toast, dock }: { session: Session; update: (p: Partial<Session>) => void; live: Live; toast: (m: string) => void; /** Blackout already has a button on screen. */ dock: boolean }) {
  const o = outputOf(session);
  const setO = (p: Partial<OutputSettings>) => update({ output: { ...o, ...p } });

  return (
    <>
      {!isPhone() && <ProjectorPanel session={session} update={update} toast={toast} />}

      <Group title="Picture" tip="Changes the whole picture, for a projector that's on the ceiling, behind a screen, or too bright. Only applies in Perform and the output window, so editing stays the right way round.">
        {!dock && <Toggle label="Blackout" tip="Everything black, instantly. Keyboard: B." value={session.frames.blackout} onChange={live.blackout} />}
        <Toggle label="Mirror left–right" tip="For rear projection, or a projector behind the screen." value={o.flipH} onChange={(v) => setO({ flipH: v })} />
        <Toggle label="Flip upside down" tip="For a projector hanging from the ceiling." value={o.flipV} onChange={(v) => setO({ flipV: v })} />
        <Row label="Rotate" tip="For a projector on its side, or a portrait screen."><Seg value={String(o.rotate) as "0" | "90" | "180" | "270"} onChange={(v) => setO({ rotate: +v as OutputSettings["rotate"] })} options={[{ id: "0", label: "0°" }, { id: "90", label: "90°" }, { id: "180", label: "180°" }, { id: "270", label: "270°" }]} /></Row>
        {isPhone() && <Row label="Picture shape" tip="The shape of the picture going out. Wide is right for a projector or TV. Tall is for a phone or screen standing on its end, such as a phone inside a ghost box. Shapes you've already made keep their proportions, but they will need lining up again."><Seg value={o.tall ? "tall" : "wide"} onChange={(v) => { const tall = v === "tall" || undefined, a = stageAspect(); if (!!tall === !!o.tall) return; update({ output: { ...o, tall }, frames: { ...session.frames, surfaces: refit(session.frames.surfaces, a, 1 / a) } }); }} options={[{ id: "wide", label: "Wide" }, { id: "tall", label: "Tall" }]} /></Row>}
        <Slider label="Master brightness" tip="Dims or boosts everything at once." value={o.brightness} min={0} max={1.5} onChange={(v) => setO({ brightness: v })} format={(v) => `${Math.round(v * 100)}%`} />
        <ExitFadeToggle />
      </Group>

      <RemoteGroup live={live} toast={toast} />

      <MidiGroup session={session} update={update} midi={live.midi} />
    </>
  );
}

/** Let another phone run the show: Go, Back, Stop, cues, blackout. */
function RemoteGroup({ live, toast }: { live: Live; toast: (m: string) => void }) {
  return (
    <Group title="Phone remote" tip="Control this show from another phone: Go, Back, Stop, jump to any cue, blackout and brightness, or edit the projection itself. The show can run on a laptop or on another phone (e.g. the one plugged into the projector). Both need internet. You can also edit the shapes from it. Small control messages and stills go between them, and any photo or video you add from the remote.">
        <Toggle label="Allow a remote" value={live.remote.on} onChange={live.remote.setOn} />
        {live.remote.on && <>
          <div className="code-big">{live.remote.code}</div>
          <p className="note">On the other phone, open <b>{remoteLink(live.remote.code).replace(/^https?:\/\//, "")}</b> — or open the app there, go to Output › Use this phone as a remote, and type the code.</p>
          <div className="btns">
            <Btn onClick={() => { navigator.clipboard?.writeText(remoteLink(live.remote.code)).then(() => toast("Link copied — send it to the other phone"), () => toast(remoteLink(live.remote.code))); }}>Copy link</Btn>
            {navigator.share && <Btn onClick={() => navigator.share({ title: "Mapster remote", url: remoteLink(live.remote.code) }).catch(() => {})}>Share link</Btn>}
            <Btn onClick={live.remote.newCode}>New code</Btn>
          </div>
          <p className={live.remote.status.state === "error" ? "warn" : "note"}>
            {live.remote.status.state === "starting" ? "Connecting…" : live.remote.status.state === "error" ? live.remote.status.message : live.remote.status.remotes ? `✓ ${live.remote.status.remotes} remote connected` : "Ready — waiting for a remote."}
          </p>
        </>}
        <div className="btns"><Btn onClick={() => { const c = prompt("Code shown on the show phone:"); if (c) location.hash = `remote=${c.trim().toUpperCase()}`; }}>Use this device as a remote</Btn></div>
      </Group>
  );
}
