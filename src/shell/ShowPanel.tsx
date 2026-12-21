import { useEffect, useState } from "react";
import { deleteSession, listSessions } from "../store/db";
import { newSession, uid, type ModeId, type Session } from "../store/session";
import { Btn, Group, Toggle, setTipsOn, tipsOn } from "./ui";
import { withDefaults } from "../store/useSession";

type Props = { session: Session; replace: (s: Session) => void; update: (p: Partial<Session>) => void; seed: (m: ModeId) => Session; toast: (m: string) => void };

export function ShowPanel({ session, replace, update, seed, toast }: Props) {
  const [all, setAll] = useState<Session[]>([]);
  const refresh = () => listSessions().then((l) => setAll(l.sort((a, b) => b.updated - a.updated)));
  useEffect(() => { refresh(); }, [session.id]);

  return (
    <>
      <Group title="This show">
        <div className="row"><input className="name-in" value={session.name} onChange={(e) => update({ name: e.target.value })} aria-label="Show name" /></div>
        <div className="btns">
          <Btn kind="primary" onClick={() => { replace(newSession(session.mode)); toast("New blank show"); }}>New blank</Btn>
          <Btn onClick={() => { replace(seed(session.mode)); toast("New show from the starter layout"); }}>New from starter</Btn>
          <Btn onClick={() => { replace({ ...structuredClone(session), id: uid(), name: session.name + " copy", updated: Date.now() }); toast("Duplicated"); }}>Duplicate</Btn>
        </div>
        <p className="note">Shows save on this device automatically.</p>
      </Group>
      <Group title="Help">
        <TipsToggle />
      </Group>
      <Group title="Saved shows">
        <div className="sessions">
          {all.map((s) => (
            <div key={s.id} className={`session-row ${s.id === session.id ? "on" : ""}`}>
              <span>{s.name}<br /><small>{new Date(s.updated).toLocaleString()}</small></span>
              {s.id !== session.id && <Btn onClick={() => replace(withDefaults(s))}>Open</Btn>}
              {s.id !== session.id && <Btn kind="danger" onClick={async () => { if (confirm(`Delete "${s.name}"?`)) { await deleteSession(s.id); refresh(); } }}>Delete</Btn>}
            </div>
          ))}
        </div>
      </Group>
    </>
  );
}

function TipsToggle() {
  const [on, setOn] = useState(tipsOn());
  return <Toggle label="Show tips (i)" value={on} onChange={(v) => { setTipsOn(v); setOn(v); }} />;
}
