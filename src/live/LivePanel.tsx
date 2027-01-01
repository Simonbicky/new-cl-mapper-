import { useEffect, useState } from "react";
import { Btn, Group, NumberIn, Row, Seg, Slider, Toggle } from "../shell/ui";
import type { Cue, OutputSettings, Session } from "../store/session";
import { captureCue, cuesIn, isStopped } from "./cues";
import { ScenesGroup } from "./ScenesGroup";
import { ProjectorPanel } from "./ProjectorPanel";
import { remoteLink } from "./remote";
import { outputOf, type Auto, type Live } from "./useLive";
import { LoopAllToggle } from "../media/useLoops";
import { ExitFadeToggle } from "../shell/ExitPerform";

const MODE_NAME: Record<string, string> = { frames: "Map", ghost: "Ghost", scene: "3D scene", fx: "FX", railway: "Railway" };

export function LivePanel({ session, update, live, advanced, toast }: { session: Session; update: (p: Partial<Session>) => void; live: Live; advanced: boolean; toast: (m: string) => void }) {
  const cues = session.cues ?? [];
  const list = cuesIn(session), at = session.cueIdx ?? -1; // what GO is working through: a scene, or the cues below
  const scene = session.scenes?.find((x) => x.id === session.playing);
  const idx = scene ? -1 : at;
  /** While a scene is playing, editing the cue list must not move its place. */
  const setCues = (c: Cue[], extra: Partial<Session> = {}) => update({ cues: c, ...(scene ? {} : extra) });
  const patchCue = (i: number, p: Partial<Cue>) => setCues(cues.map((c, j) => (j === i ? { ...c, ...p } : c)));
  const o = outputOf(session);
  const setO = (p: Partial<OutputSettings>) => update({ output: { ...o, ...p } });
  const next = list.length ? list[(at + 1) % list.length] : null;
  const [editing, setEditing] = useState<number | null>(null);

  return (
    <>
      <Group title="Cues" tip="A cue is a saved look: what every shape shows, the FX effects, the ghost clip and which tab is on screen. Go steps to the next one. Positions aren't saved in cues, so lining up shapes later never gets undone.">
        <div className="go-row">
          <button className="back-btn" disabled={!list.length} onClick={live.back}>◀ Back</button>
          <button className="stop-btn" disabled={!list.length || isStopped(session)} onClick={live.stop} aria-label="Stop the show: fade to black">■ Stop</button>
          <button className="go-btn" disabled={!list.length} onClick={live.go}>GO ▶</button>
        </div>
        {live.auto && <Countdown auto={live.auto} onHold={live.hold} />}
        {scene && <div className="count-row playing"><span>Scene: <b>{scene.name}</b>{at >= 0 ? `, cue ${at + 1} of ${list.length}` : ""}</span><Btn onClick={() => live.cancel({ playing: undefined, cueIdx: -1 })}>Use my cues</Btn></div>}
        {list.length > 0 && isStopped(session) && <><p className="cue-next">Stopped. GO starts again from cue 1.</p><div className="btns"><Btn onClick={() => live.blackout(false)}>Bring the picture back to edit</Btn></div></>}
        {next && !isStopped(session) && <p className="cue-next">Next: {((at + 1) % list.length) + 1}. {next.name}</p>}
        <div className="cue-list">
          {cues.map((c, i) => (
            <div key={c.id} className={`cue-row ${i === idx ? "on" : ""}`}>
              <span className="cue-num">{i + 1}</span>
              {editing === i
                ? <input className="name-in" autoFocus value={c.name} onChange={(e) => patchCue(i, { name: e.target.value })} onBlur={() => setEditing(null)} onKeyDown={(e) => e.key === "Enter" && setEditing(null)} />
                : <span className="cue-name" onClick={() => live.goto(i, 0, null)}>{c.name}<small>{c.steps ? `${c.steps.length} steps · ${c.steps.reduce((a, x) => a + (x.hold ?? 0), 0)}s` : MODE_NAME[c.mode]} · {c.fade ? `${c.fade}s fade` : "cut"} · {c.hold ? `${c.hold}s then ${c.end === "stop" ? "stop" : "next"}` : "waits for GO"}</small></span>}
              <button className="icon-btn" aria-label="Rename" onClick={() => setEditing(i)}>✎</button>
              <button className="icon-btn" aria-label="Save the current look into this cue" title="Update" onClick={() => { patchCue(i, { ...captureCue(session, c.name, c.fade), id: c.id }); toast(`Cue ${i + 1} updated to the current look`); }}>⟳</button>
              <button className="icon-btn" aria-label="Delete cue" onClick={() => { if (confirm(`Delete "${c.name}"?`)) setCues(cues.filter((_, j) => j !== i), { cueIdx: idx >= i ? idx - 1 : idx }); }}>✕</button>
            </div>
          ))}
        </div>
        {idx >= 0 && cues[idx] && !cues[idx].steps && <>
          <div className="cue-hold"><Row label="Play for" tip="How long this cue stays on before the next one starts by itself. 'GO' waits for you to press GO (or the remote / pedal).">
            <Seg value={String(cues[idx].hold ?? 0)} onChange={(v) => patchCue(idx, { hold: +v || undefined, ...(+v ? {} : { end: undefined }) })}
              options={[{ id: "0", label: "GO" }, { id: "5", label: "5s" }, { id: "10", label: "10s" }, { id: "30", label: "30s" }, { id: "60", label: "60s" }]} />
          </Row></div>
          {advanced && <NumberIn label="Exact time" value={cues[idx].hold ?? 0} step={0.5} unit="s" onChange={(v) => patchCue(idx, { hold: v > 0 ? v : undefined, ...(v > 0 ? {} : { end: undefined }) })} />}
          {!!cues[idx].hold && <div className="cue-hold"><Row label="Then" tip="What happens when its time is up. Next cue: carry on down the list. Stop: fade to black and wait for GO, even if the list is set to loop.">
            <Seg value={cues[idx].end ?? "next"} onChange={(v) => patchCue(idx, { end: v === "stop" ? "stop" : undefined })} options={[{ id: "next", label: "Next cue" }, { id: "stop", label: "■ Stop" }]} />
          </Row></div>}
        </>}
        {cues.some((c) => c.hold) && <Toggle label="Loop the list" tip="After the last timed cue, start again from cue 1 — for an installation that runs on its own." value={!!session.cueLoop} onChange={(v) => update({ cueLoop: v })} />}
        {advanced && idx >= 0 && cues[idx] && <>
          <Slider label="Fade" tip="How long this cue takes to dip through black. 0 cuts straight to it." value={cues[idx].fade} min={0} max={5} step={0.25} unit="s" onChange={(v) => patchCue(idx, { fade: v })} />
          <div className="btns">
            <Btn disabled={idx === 0} onClick={() => { const l = [...cues]; [l[idx - 1], l[idx]] = [l[idx], l[idx - 1]]; setCues(l, { cueIdx: idx - 1 }); }}>Move up</Btn>
            <Btn disabled={idx === cues.length - 1} onClick={() => { const l = [...cues]; [l[idx + 1], l[idx]] = [l[idx], l[idx + 1]]; setCues(l, { cueIdx: idx + 1 }); }}>Move down</Btn>
          </div>
        </>}
        <div className="btns">
          <Btn kind="primary" onClick={() => { const c = captureCue(isStopped(session) ? { ...session, frames: { ...session.frames, blackout: false } } : session, `Cue ${cues.length + 1}`); setCues([...cues, c], { cueIdx: cues.length }); toast("Saved the current look as a cue"); }}>＋ Save current look as a cue</Btn>
        </div>
        <p className="note">Set up a look in any tab, then save it here. Tap a cue's name to jump to it, ⟳ to update it, ✎ to rename. Keyboard: Space or → is Go, ← is Back, B is blackout, S is stop, H is hold. Bluetooth page-turner pedals and presentation clickers work too.</p>
      </Group>

      <ScenesGroup session={session} update={update} live={live} toast={toast} />

      <Group title="Output" tip="Changes the whole picture, for a projector that's on the ceiling, behind a screen, or too bright. Only applies in Perform and the output window, so editing stays the right way round.">
        <Toggle label="Mirror left–right" tip="For rear projection, or a projector behind the screen." value={o.flipH} onChange={(v) => setO({ flipH: v })} />
        <Toggle label="Flip upside down" tip="For a projector hanging from the ceiling." value={o.flipV} onChange={(v) => setO({ flipV: v })} />
        <Row label="Rotate" tip="For a projector on its side, or a portrait screen."><Seg value={String(o.rotate) as "0" | "90" | "180" | "270"} onChange={(v) => setO({ rotate: +v as OutputSettings["rotate"] })} options={[{ id: "0", label: "0°" }, { id: "90", label: "90°" }, { id: "180", label: "180°" }, { id: "270", label: "270°" }]} /></Row>
        <Slider label="Master brightness" tip="Dims or boosts everything at once." value={o.brightness} min={0} max={1.5} onChange={(v) => setO({ brightness: v })} format={(v) => `${Math.round(v * 100)}%`} />
        <LoopAllToggle />
        <ExitFadeToggle />
        <Toggle label="Blackout" tip="Everything black, instantly. Keyboard: B." value={session.frames.blackout} onChange={live.blackout} />
      </Group>

      <ProjectorPanel session={session} update={update} toast={toast} />

      <RemoteGroup live={live} toast={toast} />

      <Group title="MIDI">
        <div className="soon">
          <b>Coming soon</b>
          <p className="note">Fire cues from MIDI: Stage Traxx 4 on your gig phone or the Behringer Wing sends a note or program change, and the visuals change with the backing track — no hands needed. (Web MIDI works in Chrome and Edge on a laptop; iPhone Safari doesn't support it yet, so it will start on the laptop.)</p>
        </div>
      </Group>
    </>
  );
}

/** "Next cue in 7s" with a bar that runs down. */
function Countdown({ auto, onHold }: { auto: Auto; onHold: () => void }) {
  const [now, setNow] = useState(performance.now());
  useEffect(() => { let r = 0; const tick = () => { setNow(performance.now()); r = requestAnimationFrame(tick); }; tick(); return () => cancelAnimationFrame(r); }, []);
  const held = auto.held !== undefined, left = auto.held ?? Math.max(0, auto.endsAt - now);
  return (
    <div className="countdown">
      <div className="count-row"><span>{held ? `On hold, ${Math.ceil(left / 1000)}s left` : `${auto.ends === "stop" ? "Stops" : "Next cue"} in ${Math.ceil(left / 1000)}s`}</span><Btn onClick={onHold}>{held ? "▶ Carry on" : "❚❚ Hold"}</Btn></div>
      <div className="bar"><span style={{ width: `${(left / auto.total) * 100}%`, transition: "none" }} /></div>
    </div>
  );
}

/** Let another phone run the show: Go, Back, Stop, cues, blackout. Used in Live and Map. */
export function RemoteGroup({ live, toast }: { live: Live; toast: (m: string) => void }) {
  return (
    <Group title="Phone remote" tip="Control this show from another phone: Go, Back, Stop, jump to any cue, blackout and brightness, or edit the projection itself. The show can run on a laptop or on another phone (e.g. the one plugged into the projector). Both need internet. You can also edit the shapes from it. Small control messages and stills go between them, and any photo or video you add from the remote.">
        <Toggle label="Allow a remote" value={live.remote.on} onChange={live.remote.setOn} />
        {live.remote.on && <>
          <div className="code-big">{live.remote.code}</div>
          <p className="note">On the other phone, open <b>{remoteLink(live.remote.code).replace(/^https?:\/\//, "")}</b> — or open the app there, go to Live › Use as a remote and type the code.</p>
          <div className="btns">
            <Btn onClick={() => { navigator.clipboard?.writeText(remoteLink(live.remote.code)).then(() => toast("Link copied — send it to the other phone"), () => toast(remoteLink(live.remote.code))); }}>Copy link</Btn>
            {navigator.share && <Btn onClick={() => navigator.share({ title: "Tree Frames remote", url: remoteLink(live.remote.code) }).catch(() => {})}>Share link</Btn>}
            <Btn onClick={live.remote.newCode}>New code</Btn>
          </div>
          <p className={live.remote.status.state === "error" ? "warn" : "note"}>
            {live.remote.status.state === "starting" ? "Connecting…" : live.remote.status.state === "error" ? live.remote.status.message : live.remote.status.remotes ? `✓ ${live.remote.status.remotes} remote connected` : "Ready — waiting for a remote."}
          </p>
        </>}
        <div className="btns"><Btn onClick={() => { const c = prompt("Code shown on the show phone:"); if (c) location.hash = `remote=${c.trim().toUpperCase()}`; }}>Use this phone as a remote</Btn></div>
      </Group>
  );
}
