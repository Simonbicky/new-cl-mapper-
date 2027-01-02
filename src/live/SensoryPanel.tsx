import { Btn, Group, Toggle } from "../shell/ui";
import type { Sensory, Session } from "../store/session";
import { send } from "./bus";
import { Comfort } from "./Comfort";
import { Play } from "./Play";
import { RoomGrid } from "./RoomGrid";
import { isRoom, offered, ROOMS } from "./sensory";
import type { Live } from "./useLive";

export function SensoryPanel({ session, update, live, toast, dock }: { session: Session; update: (p: Partial<Session>) => void; live: Live; toast: (m: string) => void; /** The comfort sliders are already on screen. */ dock: boolean }) {
  const s = session.sensory ?? {}, set = (p: Partial<Sensory>) => update({ sensory: { ...s, ...p } });
  const show = offered(s).map((r) => r.id as string);
  const pick = (list: string[], id: string, done: (next: string[]) => void) => { const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id]; if (next.length) done(next); else toast("Leave at least one choice"); };
  const chips = (all: readonly { id: string; label: string }[], on: string[], done: (next: string[]) => void) => <div className="chip-grid tiny">{all.map((r) => <button key={r.id} className={`chip ${on.includes(r.id) ? "on" : ""}`} aria-pressed={on.includes(r.id)} onClick={() => pick(on, r.id, done)}>{r.label}</button>)}</div>;
  return (
    <>
      <Group title="Sensory space" tip="Everyone's different: what calms one person can be too much for another, or not enough. Start dim and slow, and let the person change it.">
        <Toggle label="Turned on" tip="Flashing effects become a slow colour, hit pads stop, effects ignore sound, and every change fades. Your own videos aren't changed, so check them yourself." value={!!s.on} onChange={(on) => live.setSensory({ on, quiet: false })} />
        <p className="note">{s.on ? "✓ The app's own effects won't flash, and every change fades. Check your own videos for flashing." : "Picking something below turns this on."}</p>
      </Group>
      <Group title="What's on the wall" tip="Goes on your biggest shape. With no shapes yet, it fills the whole picture."><RoomGrid s={s} onPick={live.room} /></Group>
      {s.on && !s.quiet && <Group title="Play" tip="Every scene notices touch, humming and the one button. The controller has the same three.">
        <Play s={s} emit={send} onQuiet={() => live.quiet(true)} />
      </Group>}
      {!dock && <Group title="Comfort"><Comfort s={s} onChange={live.setSensory} onQuiet={live.quiet} /></Group>}
      <Group title="Let them control it" tip="A phone or tablet becomes a simple controller: something to play with, pictures with words, sliders and All quiet. More than one can join in. Hold the small button at the bottom to get back to the full remote.">
        {live.remote.on ? <><p className="ok-line">✓ Remote is on. On the other device, open the remote with code <b>{live.remote.code}</b>.</p><p className="note">The link to send is in Output › Phone remote.</p></>
          : <div className="btns"><Btn kind="primary" onClick={() => { live.remote.setOn(true); toast("Remote is on"); }}>Turn on the controller</Btn></div>}
        <div className="grid-label">Scenes it offers</div>{chips(ROOMS, show, (next) => set({ choices: next.filter(isRoom) }))}
        <p className="note">Fewer choices can be easier. It works over the internet, so both devices need to be online.</p>
      </Group>
    </>
  );
}
