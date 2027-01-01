import { useEffect, useState } from "react";
import { deleteSession, listSessions } from "../store/db";
import { uid, type ModeId, type Session } from "../store/session";
import { Btn, Group, Toggle, setTipsOn, tipsOn } from "./ui";
import { withDefaults } from "../store/useSession";
import { download, exportShow, importShow } from "../store/exchange";
import { useRef } from "react";
import { OfflineGroup } from "../offline/OfflineGroup";

type Props = { session: Session; replace: (s: Session) => void; startBlank: () => void; update: (p: Partial<Session>) => void; seed: (m: ModeId) => Session; toast: (m: string) => void };

export function ShowPanel({ session, replace, startBlank, update, seed, toast }: Props) {
  const [all, setAll] = useState<Session[]>([]);
  const refresh = () => listSessions().then((l) => setAll(l.sort((a, b) => b.updated - a.updated)));
  useEffect(() => { refresh(); }, [session.id]);

  return (
    <>
      <Group title="This show">
        <div className="row"><input className="name-in" value={session.name} onChange={(e) => update({ name: e.target.value })} aria-label="Show name" /></div>
        <div className="btns">
          <Btn kind="primary" onClick={startBlank}>New blank session</Btn>
          <Btn onClick={() => { replace(seed(session.mode)); toast("New show from the starter layout"); }}>New from starter</Btn>
          <Btn onClick={() => { replace({ ...structuredClone(session), id: uid(), name: session.name + " copy", updated: Date.now() }); toast("Duplicated"); }}>Duplicate</Btn>
        </div>
        <p className="note">Shows save on this device automatically.</p>
      </Group>
      <Group title="Move a show between devices" tip="Export saves this show and every video and photo it uses into one file. Import it on another phone, tablet or laptop (AirDrop, email, Google Drive, a USB stick…).">
        <ExportImport session={session} replace={replace} toast={toast} />
      </Group>
      <OfflineGroup />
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

function ExportImport({ session, replace, toast }: Pick<Props, "session" | "replace" | "toast">) {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const safe = (n: string) => n.replace(/[^\p{L}\p{N} ._-]/gu, "").trim() || "Show";
  return (
    <>
      <div className="btns">
        <Btn kind="primary" disabled={!!busy} onClick={async () => {
          setBusy("Packing the show…");
          try {
            const { blob, bytes, files } = await exportShow(session);
            download(blob, `${safe(session.name)}.treeframes.json`);
            toast(`Exported with ${files} media file${files === 1 ? "" : "s"} (${(bytes / 1048576).toFixed(1)} MB)`);
          } catch { toast("Couldn't export — the show may be too big for this device's memory."); }
          setBusy(null);
        }}>Export this show</Btn>
        <Btn disabled={!!busy} onClick={() => file.current?.click()}>Import a show</Btn>
      </div>
      {busy && <p className="note">{busy}</p>}
      <p className="note">Big videos make big files. Imported shows open as a new copy; nothing here is overwritten.</p>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = "";
        if (!f) return;
        setBusy("Importing…");
        try {
          const { session: s, added } = await importShow(await f.text());
          replace(withDefaults(s));
          toast(`Imported "${s.name}"${added ? ` with ${added} media file${added === 1 ? "" : "s"}` : ""}`);
        } catch (err) { toast(err instanceof Error ? err.message : "Couldn't import that file."); }
        setBusy(null);
      }} />
    </>
  );
}
