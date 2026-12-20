import { useCallback, useEffect, useRef, useState } from "react";
import { lastSessionId, loadSession, saveSession } from "./db";
import { newSession, type ModeId, type Session } from "./session";

export function useSession(seed: (mode: ModeId) => Session) {
  const [session, setSession] = useState<Session | null>(null);
  const timer = useRef<number>(0);

  useEffect(() => {
    (async () => {
      const id = await lastSessionId();
      const s = (id && (await loadSession(id))) || seed("frames");
      setSession({ ...newSession(s.mode), ...s }); // fills fields added since it was saved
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
