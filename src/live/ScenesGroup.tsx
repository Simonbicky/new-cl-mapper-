import { useState } from "react";
import { Btn, Group, Toggle } from "../shell/ui";
import type { CueScene, Session } from "../store/session";
import { isSaved, openScene, saveScene, sceneNote } from "./cues";
import type { Live } from "./useLive";

/** Saved lists of cues, apart from the list being worked on. */
export function ScenesGroup({ session, update, live, toast }: { session: Session; update: (p: Partial<Session>) => void; live: Live; toast: (m: string) => void }) {
  const scenes = session.scenes ?? [], cues = session.cues ?? [];
  const [naming, setNaming] = useState<string | null>(null);
  const patch = (id: string, p: Partial<CueScene>) => update({ scenes: scenes.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  const replaceOk = () => isSaved(session) || confirm("The cues you're working on aren't saved as a scene. Replace them?");
  const opened = scenes.find((x) => x.id === session.opened), changed = cues.length > 0 && !isSaved(session);
  const playing = scenes.find((x) => x.id === session.playing);
  return (
    <Group title="Scenes" tip="A scene is a saved list of cues, such as one song or one part of a show. Scenes are kept apart from the cues above: play one from here, or open it to change it.">
      <div className="cue-list">
        {scenes.map((x) => (
          <div key={x.id} className={`cue-row ${x.id === session.playing ? "on" : ""}`}>
            <button className="cue-num" aria-label={`Play ${x.name}`} onClick={() => live.goto(0, 0, x.id)}>▶</button>
            {naming === x.id
              ? <input className="name-in" aria-label="Scene name" autoFocus onFocus={(e) => e.target.select()} value={x.name} onChange={(e) => patch(x.id, { name: e.target.value })} onBlur={() => setNaming(null)} onKeyDown={(e) => e.key === "Enter" && setNaming(null)} />
              : <span className="cue-name" onClick={() => live.goto(0, 0, x.id)}>{x.name || "Untitled scene"}<small>{sceneNote(x)}</small></span>}
            <button className="icon-btn" aria-label={`Rename ${x.name}`} onClick={() => setNaming(x.id)}>✎</button>
            <Btn onClick={() => { if (!replaceOk()) return; live.cancel(openScene(x)); toast(`“${x.name}” is open in Cues. Change it there, then tap Save changes here.`); }}>Open</Btn>
            <button className="icon-btn" aria-label={`Delete ${x.name}`} onClick={() => { if (!confirm(`Delete the scene "${x.name}"?`)) return; const p = { scenes: scenes.filter((k) => k.id !== x.id) }; if (x.id === session.playing) live.cancel({ ...p, playing: undefined, cueIdx: -1 }); else update(p); }}>✕</button>
          </div>
        ))}
      </div>
      {playing && <Toggle label="Loop this scene" value={!!playing.loop} onChange={(loop) => patch(playing.id, { loop })} />}
      <div className="btns">
        {opened && changed && <Btn kind="primary" onClick={() => { const { cues: c, loop } = saveScene(session, ""); patch(opened.id, { cues: c, loop }); toast(`Saved the changes to “${opened.name}”`); }}>Save changes to “{opened.name}”</Btn>}
        <Btn kind={changed && !opened ? "primary" : undefined} disabled={!cues.length} onClick={() => { const x = saveScene(session, `Scene ${scenes.length + 1}`); update({ scenes: [...scenes, x], opened: x.id }); setNaming(x.id); toast("Saved to Scenes. Type a name for it."); }}>＋ Save my cues as a {opened && changed ? "new " : ""}scene</Btn>
        {cues.length > 0 && <Btn onClick={() => { if (!replaceOk()) return; const p = { cues: [], opened: undefined }; if (session.playing) update(p); else live.cancel({ ...p, cueIdx: -1 }); toast("Cue list cleared. Your scenes are still saved."); }}>Start a new list</Btn>}
      </div>
      {!cues.length && !scenes.length && <p className="note">Save a few cues above first, then keep them here as a scene.</p>}
    </Group>
  );
}
