import { Btn, Group, Toggle } from "../shell/ui";
import type { Session } from "../store/session";
import { send } from "./bus";
import { Comfort } from "./Comfort";
import { isRoom, offered, ROOMS } from "./sensory";
import { TouchPad } from "./TouchPad";
import type { Live } from "./useLive";

export function SensoryPanel({ session, update, live, toast, dock }: { session: Session; update: (p: Partial<Session>) => void; live: Live; toast: (m: string) => void; /** The comfort sliders are already on screen. */ dock: boolean }) {
  const s = session.sensory ?? {}, set = (p: Partial<typeof s>) => update({ sensory: { ...s, ...p } });
  const show = offered(s).map((r) => r.id);
  return (
    <>
      <Group title="Sensory space" tip="Everyone's different: what calms one person can be too much for another, or not enough. Start dim and slow, and let the person change it.">
        <Toggle label="Turned on" tip="Flashing effects become a slow colour, hit pads stop, effects ignore sound, and every change fades. Your own videos aren't changed, so check them yourself." value={!!s.on} onChange={(on) => live.setSensory({ on, quiet: false })} />
        <p className="note">{s.on ? "✓ The app's own effects won't flash, and every change fades. Check your own videos for flashing." : "Picking something below turns this on."}</p>
      </Group>
      <Group title="What's on the wall" tip="Goes on your biggest shape. With no shapes yet, it fills the whole picture.">
        <div className="room-grid">{ROOMS.map((r) => <button key={r.id} className={`room ${s.on && s.room === r.id && !s.quiet ? "on" : ""}`} aria-pressed={!!s.on && s.room === r.id} onClick={() => live.room(r.id)}><i aria-hidden>{r.icon}</i>{r.label}</button>)}</div>
        {s.on && s.room === "touch" && !s.quiet && <TouchPad onTouch={(x, y) => send({ type: "touch", x, y })} />}
      </Group>
      {!dock && <Group title="Comfort"><Comfort s={s} onChange={live.setSensory} onQuiet={live.quiet} /></Group>}
      <Group title="Let them control it" tip="A phone or tablet becomes a simple controller: pictures with words, a touch pad, three sliders and All quiet. Hold the small button at the bottom to get back to the full remote.">
        {live.remote.on ? <><p className="ok-line">✓ Remote is on. On the other device, open the remote with code <b>{live.remote.code}</b>.</p><p className="note">The link to send is in {dock ? "Output" : "Cues"} › Phone remote.</p></>
          : <div className="btns"><Btn kind="primary" onClick={() => { live.remote.setOn(true); toast("Remote is on"); }}>Turn on the controller</Btn></div>}
        <div className="grid-label">Choices it offers</div>
        <div className="chip-grid tiny">{ROOMS.map((r) => { const on = show.includes(r.id); return <button key={r.id} className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => { const next = on ? show.filter((x) => x !== r.id) : [...show, r.id]; if (!next.length) return toast("Leave at least one choice"); set({ choices: next.filter(isRoom) }); }}>{r.label}</button>; })}</div>
        <p className="note">Fewer choices can be easier. It works over the internet, so both devices need to be online.</p>
      </Group>
    </>
  );
}
