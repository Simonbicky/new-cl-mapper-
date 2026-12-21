import { useCallback, useEffect, useRef, useState } from "react";
import { lastSessionId, loadSession, saveSession } from "./db";
import { loadInitial, makeSaver } from "./saver";
import { newSession, type ModeId, type Session } from "./session";

/** Fill in fields added to the app since a show was saved. */
export function withDefaults(s: Session): Session {
  const d = newSession(s.mode);
  return { ...d, ...s, frames: { ...d.frames, ...s.frames }, ghost: { ...d.ghost, ...s.ghost, fig: { ...d.ghost.fig, ...s.ghost?.fig } }, scene: { ...d.scene, ...s.scene }, fx: { ...d.fx, ...s.fx }, railway: { ...d.railway, ...s.railway } };
}

export function useSession(seed: (mode: ModeId) => Session, toast: (m: string) => void) {
  const [session, setSession] = useState<Session | null>(null);
  const saver = useRef(makeSaver<Session>(saveSession, 400, () => toast("Couldn't save — the phone may be out of storage.")));
  const loaded = useRef(false);

  useEffect(() => {
    loadInitial(async () => { const id = await lastSessionId(); return id ? loadSession(id) : undefined; }, () => seed("frames"), 4000)
      .then(({ value, failed }) => {
        if (failed) toast("Couldn't open saved shows — starting a fresh one.");
        setSession(withDefaults(value));
      });
    // save immediately when the app is hidden or closed, so the last drag is never lost
    const flush = () => saver.current.flush();
    const onVis = () => document.visibilityState === "hidden" && flush();
    // and when a finger lifts: the end of a drag is the moment worth keeping (writes started during close can be cancelled)
    const onUp = () => setTimeout(flush, 50);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flush);
    window.addEventListener("pointerup", onUp);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pagehide", flush); window.removeEventListener("pointerup", onUp); };
  }, []);

  useEffect(() => {
    if (!session) return;
    if (!loaded.current) { loaded.current = true; return; } // don't re-save what was just loaded
    saver.current.schedule(session);
  }, [session]);

  const update = useCallback((patch: Partial<Session>) => {
    setSession((prev) => (prev ? { ...prev, ...patch, updated: Date.now() } : prev));
  }, []);
  const replace = useCallback((s: Session) => setSession(s), []);
  return { session, update, replace };
}
