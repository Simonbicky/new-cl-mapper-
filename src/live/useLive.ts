// Everything that runs a show live: cue Go/Back with a fade, keyboard and page-turner pedals,
// keeping an output window in step, and answering a phone remote.
import { useCallback, useEffect, useRef, useState } from "react";
import type { OutputSettings, Session } from "../store/session";
import { micBands, micLevel, micOn, onMic } from "../modes/fx/audio";
import { listen, post, send } from "./bus";
import { applyCue, autoNext, stepIdx, stepOf } from "./cues";
import { newCode, startHost, type HostStatus, type RemoteCmd } from "./remote";

export const DEFAULT_OUTPUT: OutputSettings = { flipH: false, flipV: false, rotate: 0, brightness: 1 };
export const outputOf = (s: Session) => ({ ...DEFAULT_OUTPUT, ...s.output });

export function useLive(session: Session | null, update: (p: Partial<Session>) => void, perform: { on: boolean; enter: () => void; exit: () => void }) {
  const cur = useRef(session);
  cur.current = session;

  // timed playback: one pending timer for the fade's half-way point, one for "play for N seconds"
  const timers = useRef<number[]>([]);
  const [auto, setAuto] = useState<{ endsAt: number; total: number } | null>(null);
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; setAuto(null); };

  const goto = useCallback((idx: number, step = 0) => {
    const s = cur.current;
    const top = s?.cues?.[idx];
    if (!s || !top) return;
    clearTimers();
    const cue = stepOf(top, step);
    const ms = Math.max(0, cue.fade) * 1000;
    const run = () => {
      const now = cur.current!;
      update({ ...applyCue(now, cue), cueIdx: idx });
      const next = autoNext(now.cues ?? [], idx, step, !!now.cueLoop);
      if (next && cue.hold) {
        const hold = cue.hold * 1000;
        setAuto({ endsAt: performance.now() + hold, total: hold });
        timers.current.push(window.setTimeout(() => goto(next.idx, next.step), hold));
      }
    };
    if (ms > 0) { send({ type: "fade", ms }); timers.current.push(window.setTimeout(run, ms / 2)); } else run();
  }, [update]);
  /** Stop: no more automatic moves; the current look stays on. */
  const stop = useCallback(() => clearTimers(), []);
  // a different show is open: a timed cue from the last one must not land on it
  useEffect(() => clearTimers(), [session?.id]);
  const go = useCallback(() => { const s = cur.current; if (s?.cues?.length) goto(stepIdx(s.cueIdx, s.cues.length, 1)); }, [goto]);
  const back = useCallback(() => { const s = cur.current; if (s?.cues?.length) goto(stepIdx(s.cueIdx, s.cues.length, -1)); }, [goto]);
  const blackout = useCallback((on: boolean) => { const s = cur.current; if (s) update({ frames: { ...s.frames, blackout: on } }); }, [update]);

  // keyboard, Bluetooth page-turner pedals and presentation clickers (they send these keys)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
      if (e.key === " " || e.key === "ArrowRight" || e.key === "PageDown" || e.key === "Enter") { e.preventDefault(); go(); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); back(); }
      else if (e.key === "b" || e.key === "B") blackout(!cur.current?.frames.blackout);
      else if (e.key === "s" || e.key === "S") stop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, back, blackout, stop]);

  // Perform starts the show: play-once videos begin again, here and in the output window
  useEffect(() => { if (perform.on) send({ type: "restart" }); }, [perform.on]);

  // the projector window has no mic of its own, so pass on what this one hears
  useEffect(() => {
    let timer = 0;
    const sync = () => {
      clearInterval(timer);
      if (micOn()) timer = window.setInterval(() => post({ type: "sound", on: true, level: micLevel(), bands: micBands(16) }), 33);
      else post({ type: "sound", on: false, level: 1, bands: [] });
    };
    sync(); const off = onMic(sync);
    return () => { clearInterval(timer); off(); };
  }, []);

  // output window on the same device
  useEffect(() => { if (session) post({ type: "session", session }); }, [session]);
  useEffect(() => listen((m) => { if (m.type === "hello" && cur.current) post({ type: "session", session: cur.current }); }), []);

  // phone remote
  const [remoteOn, setRemoteOn] = useState(() => localStorage.getItem("tf-remote") === "1");
  const [code, setCode] = useState(() => localStorage.getItem("tf-remote-code") || newCode());
  const [status, setStatus] = useState<HostStatus>({ state: "starting", remotes: 0 });
  const host = useRef<ReturnType<typeof startHost> | null>(null);
  const performRef = useRef(perform); performRef.current = perform;
  useEffect(() => { localStorage.setItem("tf-remote", remoteOn ? "1" : "0"); localStorage.setItem("tf-remote-code", code); }, [remoteOn, code]);
  useEffect(() => {
    if (!remoteOn) return;
    const onCmd = (c: RemoteCmd) => {
      const s = cur.current; if (!s) return;
      if (c.cmd === "go") go(); else if (c.cmd === "stop") stop(); else if (c.cmd === "back") back(); else if (c.cmd === "cue") goto(c.idx);
      else if (c.cmd === "blackout") blackout(c.on);
      else if (c.cmd === "bright") update({ output: { ...outputOf(s), brightness: c.v } });
      else if (c.cmd === "perform") (c.on ? performRef.current.enter() : performRef.current.exit());
    };
    host.current = startHost(code, onCmd, setStatus);
    return () => { host.current?.stop(); host.current = null; };
  }, [remoteOn, code]);
  useEffect(() => {
    if (!session || !host.current) return;
    host.current.broadcast({ name: session.name, cues: (session.cues ?? []).map((c) => c.name), idx: session.cueIdx ?? -1, blackout: session.frames.blackout, brightness: outputOf(session).brightness, performing: perform.on });
  }, [session?.cues, session?.cueIdx, session?.frames.blackout, session?.output, session?.name, perform.on, status.remotes]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return { go, back, goto, stop, auto, blackout, remote: { on: remoteOn, setOn: setRemoteOn, code, newCode: () => setCode(newCode()), status } };
}
export type Live = ReturnType<typeof useLive>;
