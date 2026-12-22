import { createContext, useContext, useEffect, useRef } from "react";
import { Btn, Toggle } from "../shell/ui";
import { listen, send } from "../live/bus";
import type { Session } from "../store/session";
import { applyLoops, loopsFor, restartOnce, withLoop, withLoopAll } from "./loop";

/** Keep every video in step with the show's Loop settings, and start a play-once video from the top when it comes on. */
export function useLoops(session: Session | null) {
  const shown = useRef<Set<string>>(new Set());
  useEffect(() => { if (session) applyLoops(session); }, [session?.loopAll, session?.loops]);
  useEffect(() => {
    if (!session) return;
    const ids = new Set<string>();
    for (const s of session.frames.surfaces) for (const c of s.cells?.map((x) => x.content) ?? [s.content ?? { kind: "media" as const, mediaId: s.mediaId }]) if (c.kind === "media" && c.mediaId) ids.add(c.mediaId);
    const fresh = [...ids].filter((i) => !shown.current.has(i));
    shown.current = ids;
    if (fresh.length) restartOnce(fresh);
  }, [session?.frames.surfaces]);
  useEffect(() => listen((m) => { if (m.type === "restart") restartOnce(); }), []);
}

type Ctx = { session: Session; update: (p: Partial<Session>) => void };
export const LoopContext = createContext<Ctx | null>(null);

export function LoopToggle({ id }: { id: string }) {
  const x = useContext(LoopContext);
  if (!x) return null;
  const on = loopsFor(x.session, id);
  return (
    <>
      <Toggle label="Loop this video" tip="On: plays round and round. Off: plays once, then holds on its last frame. It starts again when you press Perform or a cue brings it on." value={on} onChange={(v) => x.update(withLoop(x.session, id, v))} />
      {!on && <div className="btns"><Btn onClick={() => send({ type: "restart" })}>↻ Play again from the start</Btn></div>}
    </>
  );
}

export function LoopAllToggle() {
  const x = useContext(LoopContext);
  if (!x) return null;
  const own = Object.values(x.session.loops ?? {}).filter((v) => v !== (x.session.loopAll ?? true)).length;
  return (
    <>
      <Toggle label="Loop all videos" tip="Sets every video at once, replacing any video's own Loop setting. Off: each one plays once and holds on its last frame. You can still change a single video afterwards." value={x.session.loopAll ?? true} onChange={(v) => x.update(withLoopAll(v))} />
      {own > 0 && <p className="note">{own === 1 ? "1 video has" : `${own} videos have`} a different setting of {own === 1 ? "its" : "their"} own. Flick this switch to set them all.</p>}
    </>
  );
}
