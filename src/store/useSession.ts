import { useCallback, useEffect, useRef, useState } from "react";
import { lastSessionId, loadSession, saveSession } from "./db";
import { newSession, type ModeId, type Session } from "./session";

/** Fill in fields added to the app since a show was saved. */
export function withDefaults(s: Session): Session {
  const d = newSession(s.mode);
  return { ...d, ...s, frames: { ...d.frames, ...s.frames }, ghost: { ...d.ghost, ...s.ghost, fig: { ...d.ghost.fig, ...s.ghost?.fig } }, scene: { ...d.scene, ...s.scene }, fx: { ...d.fx, ...s.fx } };
}

export function useSession(seed: (mode: ModeId) => Session) {
  const [session, setSession] = useState<Session | null>(null);
  const timer = useRef<number>(0);

  useEffect(() => {
    (async () => {
      const id = await lastSessionId();
      const s = (id && (await loadSession(id))) || seed("frames");
      setSession(withDefaults(s));
    })();
  }, []);

  const persist = (s: Session) => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => saveSession(s), 400);
  };

  const update = useCallback((patch: Partial<Session>) => {
    setSession((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch, updated: Date.now() };
      persist(next);
      return next;
    });
  }, []);

  const replace = useCallback((s: Session) => { persist(s); setSession(s); }, []);
  return { session, update, replace };
}
