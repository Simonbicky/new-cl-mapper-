import { useCallback, useEffect, useRef, useState } from "react";
import { lastSessionId, loadSession, saveSession } from "./db";
import { loadInitial, makeSaver } from "./saver";
import { History } from "./history";
import { blankSession, isBlank, newSession, type ModeId, type Session } from "./session";

/** Fill in fields added to the app since a show was saved. */
export function withDefaults(s: Session): Session {
  const mode = (s.mode as string) === "fx" ? "frames" : s.mode; // FX tab merged into Map
  const d = newSession(mode);
  return { ...d, ...s, mode, frames: { ...d.frames, ...s.frames }, ghost: { ...d.ghost, ...s.ghost, fig: { ...d.ghost.fig, ...s.ghost?.fig } }, scene: { ...d.scene, ...s.scene }, fx: { ...d.fx, ...s.fx }, railway: { ...d.railway, ...s.railway } };
}

export function useSession(seed: (mode: ModeId) => Session, toast: (m: string) => void) {
  const [session, setSession] = useState<Session | null>(null);
  const saver = useRef(makeSaver<Session>(saveSession, 400, () => toast("Couldn't save — the phone may be out of storage.")));
  const loaded = useRef(false);
  const history = useRef(new History<Session>());
  const [, bump] = useState(0);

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
    return () => { flush(); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pagehide", flush); window.removeEventListener("pointerup", onUp); };
  }, []);

  useEffect(() => {
    if (!session) return;
    if (!loaded.current) { loaded.current = true; return; } // don't re-save what was just loaded
    saver.current.schedule(session);
  }, [session]);

  /** Something has been edited since the last cue played. */
  const edited = useRef(false);
  const update = useCallback((patch: Partial<Session>) => {
    edited.current = true;
    setSession((prev) => {
      if (!prev) return prev;
      history.current.record(prev);
      return { ...prev, ...patch, updated: Date.now() };
    });
    bump((n) => n + 1);
  }, []);
  /** Changes made by playing the show. A run of cues is one undo step at most, so Undo gets back to real edits. */
  const play = useCallback((patch: Partial<Session>) => {
    const keep = edited.current; edited.current = false;
    setSession((prev) => { if (!prev) return prev; if (keep) history.current.mark(prev); return { ...prev, ...patch, updated: Date.now() }; });
    bump((n) => n + 1);
  }, []);
  // finish any waiting save first, or an edit made just before switching shows would be lost
  const replace = useCallback((s: Session) => { saver.current.flush(); history.current = new History<Session>(); setSession(s); bump((n) => n + 1); }, []);
  const cur = useRef(session);
  cur.current = session;
  /** Start clean. The current show is saved first; if that fails, it stays open. */
  const startBlank = useCallback(async (): Promise<"new" | "already" | "failed"> => {
    const s = cur.current;
    if (!s) return "failed";
    if (isBlank(s)) { if (s.mode !== "frames") replace({ ...s, mode: "frames" }); return "already"; }
    saver.current.flush();
    try { await saveSession(s); } catch { return "failed"; }
    replace(blankSession());
    return "new";
  }, [replace]);
  const step = (dir: "undo" | "redo") => setSession((cur) => (cur ? history.current[dir](cur) ?? cur : cur));
  const undo = useCallback(() => { edited.current = false; step("undo"); bump((n) => n + 1); }, []);
  const redo = useCallback(() => { step("redo"); bump((n) => n + 1); }, []);
  return { session, update, play, replace, startBlank, undo, redo, canUndo: history.current.canUndo, canRedo: history.current.canRedo };
}
