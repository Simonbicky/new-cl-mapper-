import { useState } from "react";
import { Btn, Group, Row, Toggle } from "../shell/ui";
import type { MidiDo, Session } from "../store/session";
import { doName, midiName, sameDo } from "./midi";
import type { Midi } from "./useMidi";

const BASIC: MidiDo[] = [{ act: "go" }, { act: "back" }, { act: "stop" }, { act: "hold" }, { act: "blackout" }];

export function MidiGroup({ session, update, midi }: { session: Session; update: (p: Partial<Session>) => void; midi: Midi }) {
  const [help, setHelp] = useState(false);
  const { state, inputs } = midi.status;
  const todo: MidiDo[] = [...BASIC, ...(session.cues ?? []).map((c): MidiDo => ({ act: "cue", id: c.id })), ...(session.scenes ?? []).map((x): MidiDo => ({ act: "scene", id: x.id }))];
  const binds = session.midi ?? [], stray = binds.filter((b) => !todo.some((d) => sameDo(d, b.do)));
  return (
    <Group title="MIDI" tip="Backing tracks, a mixing desk, a keyboard or a MIDI pedal can change your visuals. Each message you teach does one thing, such as GO or a certain cue.">
      {state === "unsupported" ? <p className="note">This browser can't use MIDI. Open the app in <b>Chrome</b> or <b>Edge</b> on your laptop. iPhone and iPad browsers can't receive MIDI, but your gig phone can still send it to the laptop.</p> : <>
        <Toggle label="Listen for MIDI" value={midi.on} onChange={midi.setOn} />
        {state === "asking" && <p className="note">Waiting for permission. Choose Allow if the browser asks.</p>}
        {state === "blocked" && <p className="warn">⚠ The browser blocked MIDI. Click the icon beside the web address, allow MIDI, then turn this off and on.</p>}
        {state === "on" && <>
          <p className={inputs.length ? "ok-line" : "warn"}>{inputs.length ? `✓ Listening to ${inputs.join(", ")}` : "⚠ No MIDI gear found yet. It appears here by itself when it's connected."}</p>
          <div className="midi-last" role="status">{midi.learning ? <><b>Waiting…</b> Send the message for {doName(session, midi.learning)}.</> : midi.last ? <><b key={midi.last.n}>{midi.last.text}</b> {midi.last.did ? `${midi.last.taught ? "will now play" : "→"} ${doName(session, midi.last.did)}` : "does nothing in this show"}</> : "The last message shows here."}</div>
          <Toggle label="Program number = cue number" tip="Program 1 plays cue 1, program 2 plays cue 2, and so on, in the cue list or the scene that's playing. Nothing to teach. If your gear counts from 0, its 0 is cue 1." value={session.midiPrograms !== false} onChange={(v) => update({ midiPrograms: v ? undefined : false })} />
          <div className="grid-label">Teach a message</div>
          {todo.map((d) => {
            const b = binds.find((x) => sameDo(x.do, d)), busy = !!midi.learning && sameDo(midi.learning, d);
            return <div key={d.act + ("id" in d ? d.id : "")} className={`midi-row ${busy ? "on" : ""}`}>
              <span>{doName(session, d)}<small>{b ? midiName(b) : "Nothing yet"}</small></span>
              {b && !busy && <button className="icon-btn" aria-label={`Forget the message for ${doName(session, d)}`} onClick={() => update({ midi: binds.filter((x) => x !== b) })}>✕</button>}
              <Btn onClick={() => midi.setLearning(busy ? null : d)}>{busy ? "Cancel" : "Teach"}</Btn>
            </div>;
          })}
          {stray.length > 0 && <div className="btns"><Btn onClick={() => update({ midi: binds.filter((b) => !stray.includes(b)) })}>Clear {stray.length} for deleted cues</Btn></div>}
        </>}
        <div className="btns"><Btn onClick={() => setHelp(!help)}>{help ? "Hide" : "How do I connect my phone?"}</Btn></div>
        {help && <ol className="note midi-help">
          <li>On the Mac, open <b>Audio MIDI Setup</b>, then Window › Show MIDI Studio.</li>
          <li>Click the <b>Bluetooth</b> button, then <b>Advertise</b>.</li>
          <li>On the phone, connect to the Mac in your music app's Bluetooth MIDI settings.</li>
          <li>Come back here. The connection should be listed above. If not, turn Listen for MIDI off and on.</li>
          <li>In the music app, have each song send a program change. Play one and watch the last message appear.</li>
        </ol>}
        <p className="note">Keep this window open during the show. MIDI works with no internet.</p>
      </>}
    </Group>
  );
}
