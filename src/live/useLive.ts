// Everything that runs a show live: cue Go/Back with a fade, keyboard and page-turner pedals,
// keeping an output window in step, and answering a phone remote.
import { useCallback, useEffect, useRef, useState } from "react";
import type { OutputSettings, Session } from "../store/session";
import { micBands, micLevel, micOn, onMic } from "../modes/fx/audio";
import { listen, post, send } from "./bus";
import { applyCue, autoNext, cuesIn, isStopped, loops, stepIdx, stepOf, stopped } from "./cues";
import { editsOf, newCode, safeEdits, startHost, type HostStatus, type RemoteCmd } from "./remote";
import { addFromRemote, awayLibrary } from "./awayLibrary";
import { stageAspect } from "./projector";
import { findCue } from "./midi";
import { useMidi } from "./useMidi";
import { pagesOf, type PageId } from "./pages";
import { blocks } from "./song";
import { useSong } from "./useSong";

export const DEFAULT_OUTPUT: OutputSettings = { flipH: false, flipV: false, rotate: 0, brightness: 1 };
export const outputOf = (s: Session) => ({ ...DEFAULT_OUTPUT, ...s.output });

/** A cue counting down. held: milliseconds left while it's on hold. */
export type Auto = { endsAt: number; total: number; ends: "next" | "stop"; then: () => void; held?: number };

export function useLive(session: Session | null, update: (p: Partial<Session>) => void, perform: { on: boolean; enter: () => void; exit: () => void }, history: { undo: () => void; redo: () => void; canUndo: boolean; canRedo: boolean }) {
  const cur = useRef(session);
  cur.current = session;

  // timed playback: one pending timer for the fade's half-way point, one for "play for N seconds"
  const timers = useRef<number[]>([]);
  const [auto, setAutoState] = useState<Auto | null>(null);
  const autoRef = useRef<Auto | null>(null);
  const setAuto = (a: Auto | null) => { autoRef.current = a; setAutoState(a); };
  const fire = useRef<(idx: number, page: PageId, cut: boolean) => void>(() => {});
  const song = useSong(cur, fire), songRef = useRef(song); songRef.current = song;
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; setAuto(null); };
  /** Stop: fade to black and go back to the start of the list. */
  const stop = useCallback(() => {
    const s = cur.current;
    clearTimers(); songRef.current.end();
    if (!s || isStopped(s)) return;
    if (s.frames.blackout) return update(stopped(s)); // already dark: nothing to fade
    send({ type: "fade", ms: 1000 });
    timers.current.push(window.setTimeout(() => cur.current && update(stopped(cur.current)), 500));
  }, [update]);
  const wait = (ms: number, total: number, ends: Auto["ends"], then: () => void) => {
    setAuto({ endsAt: performance.now() + ms, total, ends, then });
    timers.current.push(window.setTimeout(then, ms));
  };

  /** Play a cue. playing: a scene's id, null for the working list, or leave it out to stay in the one that's on. */
  const goto = useCallback((idx: number, step = 0, playing?: string | null, from?: { song: true; cut: boolean }) => {
    const s = cur.current;
    clearTimers();
    const inScene = playing === undefined ? s?.playing : playing ?? "";
    const top = s && cuesIn(s, inScene)[idx];
    if (!s || !top) return;
    // another scene takes over from a song; a cue tapped in the song's own scene shows until the next one placed on it
    if (!from && songRef.current.loaded() && songRef.current.state?.page !== (inScene || null)) songRef.current.end();
    const cue = stepOf(top, step);
    const ms = from?.cut ? 0 : Math.max(0, cue.fade) * 1000;
    const run = () => {
      const now = cur.current!, fromStop = isStopped(now);
      update({ ...applyCue(now, cue), cueIdx: idx, playing: inScene || undefined });
      if (fromStop) send({ type: "restart" }); // play-once videos begin again
      if (from || songRef.current.running(inScene || null)) return; // the timeline says what comes next
      const next = autoNext(cuesIn(now, inScene), idx, step, loops(now, inScene));
      const hold = (cue.hold ?? 0) * 1000;
      if (hold > 0 && cue.end === "stop") wait(hold, hold, "stop", stop);
      else if (next && hold > 0) wait(hold, hold, "next", () => goto(next.idx, next.step, inScene || null));
    };
    if (ms > 0) { send({ type: "fade", ms }); timers.current.push(window.setTimeout(run, ms / 2)); } else run();
  }, [update, stop]);
  fire.current = (idx, page, cut) => goto(idx, 0, page, { song: true, cut });
  /** Start a scene the way MIDI does: its song's timeline without sound if it has one, otherwise its first cue. */
  const startScene = useCallback((id: PageId) => { const s = cur.current, p = s && pagesOf(s).find((x) => x.id === id); if (!p) return; if (p.song && blocks(p).length) songRef.current.play(id, { silent: true, from: 0 }); else goto(0, 0, id); }, [goto]);
  /** Drop any countdown, then change the show. */
  const cancel = useCallback((p: Partial<Session>) => { clearTimers(); songRef.current.end(); update(p); }, [update]);
  /** Hold: the countdown waits and the current look stays on. Again carries on from there. */
  const hold = useCallback(() => {
    const g = songRef.current; if (g.state) return void (g.state.playing ? g.pause() : g.play(g.state.page, { silent: g.state.silent }));
    const a = autoRef.current;
    if (!a) return;
    if (a.held !== undefined) { clearTimers(); return wait(a.held, a.total, a.ends, a.then); }
    clearTimers(); setAuto({ ...a, held: Math.max(0, a.endsAt - performance.now()) });
  }, []);
  // a different show is open: a timed cue from the last one must not land on it
  useEffect(() => clearTimers(), [session?.id]);
  const go = useCallback(() => { const s = cur.current, n = s ? cuesIn(s).length : 0; if (n) goto(stepIdx(s!.cueIdx, n, 1)); }, [goto]);
  const back = useCallback(() => { const s = cur.current, n = s ? cuesIn(s).length : 0; if (n) goto(stepIdx(s!.cueIdx, n, -1)); }, [goto]);
  const blackout = useCallback((on: boolean) => { const s = cur.current; if (s) update({ frames: { ...s.frames, blackout: on } }); }, [update]);

  const midi = useMidi(cur, update, (d) => {
    const s = cur.current; if (!s) return;
    if (d.act === "cue") { const f = findCue(s, d.id); if (f) goto(f.idx, 0, f.playing); }
    else if (d.act === "scene") startScene(d.id || null);
    else if (d.act === "blackout") blackout(!s.frames.blackout);
    else ({ go, back, stop, hold })[d.act]();
  });

  // keyboard, Bluetooth page-turner pedals and presentation clickers (they send these keys)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
      if (e.key === " " && songRef.current.loaded()) { e.preventDefault(); hold(); } // with a song up, Space plays and pauses it
      else if (e.key === " " || e.key === "ArrowRight" || e.key === "PageDown" || e.key === "Enter") { e.preventDefault(); go(); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); back(); }
      else if (e.key === "b" || e.key === "B") blackout(!cur.current?.frames.blackout);
      else if (e.key === "s" || e.key === "S") stop();
      else if (e.key === "h" || e.key === "H") hold();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, back, blackout, stop, hold]);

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
  const [remoteOn, setRemoteOn] = useState(() => localStorage.getItem("tfdemo-remote") === "1");
  const [code, setCode] = useState(() => localStorage.getItem("tfdemo-remote-code") || newCode());
  const [status, setStatus] = useState<HostStatus>({ state: "starting", remotes: 0 });
  const host = useRef<ReturnType<typeof startHost> | null>(null);
  const performRef = useRef(perform); performRef.current = perform;
  const historyRef = useRef(history); historyRef.current = history;
  /** A remote has its editor open, and the last change taken from each. */
  const editing = useRef(false), seen = useRef<Record<string, number>>({}), sending = useRef(0);
  const tellEdit = useCallback(() => {
    if (!editing.current || sending.current) return;
    sending.current = window.setTimeout(() => { // at most 25 a second, always the latest
      sending.current = 0;
      const s = cur.current; if (!s) return;
      host.current?.tell({ kind: "edit", edits: editsOf(s), aspect: stageAspect(), seen: seen.current, canUndo: historyRef.current.canUndo, canRedo: historyRef.current.canRedo });
    }, 40);
  }, []);
  useEffect(() => { localStorage.setItem("tfdemo-remote", remoteOn ? "1" : "0"); localStorage.setItem("tfdemo-remote-code", code); }, [remoteOn, code]);
  useEffect(() => {
    if (!remoteOn) return;
    const onCmd = (c: RemoteCmd) => {
      const s = cur.current; if (!s) return;
      if (c.cmd === "go") go(); else if (c.cmd === "stop") stop(); else if (c.cmd === "hold") hold(); else if (c.cmd === "back") back(); else if (c.cmd === "cue") goto(c.idx);
      else if (c.cmd === "scene") (c.id ? goto(0, 0, c.id) : cancel({ playing: undefined, cueIdx: -1 }));
      else if (c.cmd === "blackout") blackout(c.on);
      else if (c.cmd === "bright") update({ output: { ...outputOf(s), brightness: c.v } });
      else if (c.cmd === "edit") { seen.current = { ...seen.current, [c.from]: c.n }; update(safeEdits(c.edits)); tellEdit(); }
      else if (c.cmd === "undo") historyRef.current.undo(); else if (c.cmd === "redo") historyRef.current.redo();
      else if (c.cmd === "hello-edit") { editing.current = true; tellEdit(); }
      else if (c.cmd === "library") awayLibrary().then((items) => host.current?.tell({ kind: "library", items }));
      else if (c.cmd === "add") addFromRemote(c).then((m) => host.current?.tell(m));
      else if (c.cmd === "perform") (c.on ? performRef.current.enter() : performRef.current.exit());
    };
    host.current = startHost(code, onCmd, setStatus);
    return () => { host.current?.stop(); host.current = null; editing.current = false; seen.current = {}; };
  }, [remoteOn, code]);
  useEffect(tellEdit, [session, history.canUndo, history.canRedo, tellEdit]);
  useEffect(() => {
    if (!session || !host.current) return;
    host.current.broadcast({ name: session.name, cues: cuesIn(session).map((c) => c.name), scenes: session.scenes?.map((x) => ({ id: x.id, name: x.name })), playing: session.playing, idx: session.cueIdx ?? -1, blackout: session.frames.blackout, brightness: outputOf(session).brightness, performing: perform.on, timed: auto ? (auto.held !== undefined ? "held" : "on") : undefined });
  }, [session?.cues, session?.scenes, session?.playing, session?.cueIdx, session?.frames.blackout, session?.output, session?.name, perform.on, status.remotes, auto]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return { go, back, goto, stop, hold, cancel, auto, blackout, midi, song, startScene, remote: { on: remoteOn, setOn: setRemoteOn, code, newCode: () => setCode(newCode()), status } };
}
export type Live = ReturnType<typeof useLive>;
