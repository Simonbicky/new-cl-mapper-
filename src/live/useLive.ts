// Everything that runs a show live: cue Go/Back with a fade, keyboard and page-turner pedals,
// keeping an output window in step, and answering a phone remote.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Band, OutputSettings, Sensory, Session } from "../store/session";
import { micBands, micLevel, micOn, onKick, onMic, setKickSense } from "../modes/fx/audio";
import { lineUp, tellBeat } from "../modes/fx/tempo";
import { isRoom, roomOn, safeComfort, type RoomId } from "./sensory";
import { makeSurface, rect } from "../modes/frames/model";
import { isPad, PADS, type PadId } from "./pads";
import { listen, post, send } from "./bus";
import { applyCue, autoNext, cuesIn, isStopped, loops, stepIdx, stepOf, stopped } from "./cues";
import { editsOf, newCode, safeEdits, startHost, type HostStatus, type RemoteCmd } from "./remote";
import { addFromRemote, awayLibrary } from "./awayLibrary";
import { stageAspect } from "./projector";
import { findCue } from "./midi";
import { after, forget } from "./steady";
import { useMidi } from "./useMidi";
import { pagesOf, type PageId } from "./pages";
import { blocks } from "./song";
import { useSong } from "./useSong";
import type { Card, LookId } from "../store/session";
import { fillWords } from "./band";
import { cardsOf, endBreak, isBandShape, isLook, newCard, showCard, showLook, startBreak, upNow, attachTo, clipOnShape, pickedShape, tuneLook, type Clip, type Tune } from "./night";
import { noteLetGo, playNote } from "./notes";
import { comfort } from "./sensory";

export const DEFAULT_OUTPUT: OutputSettings = { flipH: false, flipV: false, rotate: 0, brightness: 1 };
export const outputOf = (s: Session) => ({ ...DEFAULT_OUTPUT, ...s.output });

/** A cue counting down. held: milliseconds left while it's on hold. */
export type Auto = { endsAt: number; total: number; ends: "next" | "stop"; then: () => void; held?: number };

export function useLive(session: Session | null, update: (p: Partial<Session>) => void, perform: { on: boolean; enter: () => void; exit: () => void }, history: { undo: () => void; redo: () => void; canUndo: boolean; canRedo: boolean; play: (p: Partial<Session>) => void }) {
  const cur = useRef(session);
  cur.current = session;

  const { play } = history;

  // timed playback: one pending timer for the fade's half-way point, one for "play for N seconds"
  const timers = useRef<number[]>([]);
  const [auto, setAutoState] = useState<Auto | null>(null);
  const autoRef = useRef<Auto | null>(null);
  const setAuto = (a: Auto | null) => { autoRef.current = a; setAutoState(a); };
  const fire = useRef<(idx: number, page: PageId, cut: boolean) => void>(() => {});
  const song = useSong(cur, fire), songRef = useRef(song); songRef.current = song;
  const clearTimers = () => { timers.current.forEach(forget); timers.current = []; setAuto(null); };
  /** Stop: fade to black and go back to the start of the list. */
  const stop = useCallback(() => {
    const s = cur.current;
    clearTimers(); songRef.current.end();
    if (!s || isStopped(s)) return;
    if (s.frames.blackout) return play(stopped(s)); // already dark: nothing to fade
    send({ type: "fade", ms: 1000 });
    timers.current.push(after(() => cur.current && play(stopped(cur.current)), 500));
  }, [play]);
  const wait = (ms: number, total: number, ends: Auto["ends"], then: () => void) => {
    setAuto({ endsAt: performance.now() + ms, total, ends, then });
    timers.current.push(after(then, ms));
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
    const ms = s.sensory?.on ? Math.max(3, cue.fade) * 1000 : from?.cut ? 0 : Math.max(0, cue.fade) * 1000; // nothing changes suddenly in a sensory space
    const run = () => {
      const now = cur.current!, fromStop = isStopped(now);
      play({ ...applyCue(now, cue), cueIdx: idx, playing: inScene || undefined });
      if (fromStop) send({ type: "restart" }); // play-once videos begin again
      if (from || songRef.current.running(inScene || null)) return; // the timeline says what comes next
      const next = autoNext(cuesIn(now, inScene), idx, step, loops(now, inScene));
      const hold = (cue.hold ?? 0) * 1000;
      if (hold > 0 && cue.end === "stop") wait(hold, hold, "stop", stop);
      else if (next && hold > 0) wait(hold, hold, "next", () => goto(next.idx, next.step, inScene || null));
    };
    if (ms > 0) { send({ type: "fade", ms }); timers.current.push(after(run, ms / 2)); } else run();
  }, [play, stop]);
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
  const blackout = useCallback((on: boolean) => { const s = cur.current; if (s) play({ frames: { ...s.frames, blackout: on } }); }, [play]);

  // the band: none of this is an edit, so Undo leaves it alone
  /** The next tap may come before this one has been drawn, so it starts from here. With nothing set up yet there'd be nothing to see, so the first tap makes a backdrop. Changing what someone's own shapes show can be undone. */
  const change = useCallback((f: (s: Session) => Partial<Session>) => { const s = cur.current; if (!s) return; clearTimers(); songRef.current.end(); const p = f(s); cur.current = { ...s, ...p }; (s.frames.surfaces.some(isBandShape) ? play : update)(p); }, [play, update]);
  const look = useCallback((id: LookId | Clip) => change((s) => { const p = showLook(s, id); return { ...p, band: { ...s.band, breakEnd: undefined, before: undefined } }; }), [change]);
  const tune = useCallback((p: Tune) => { if (cur.current && upNow(cur.current).look) change((s) => tuneLook(s, p)); }, [change]);
  /** Changing how a clip already up is shown keeps the words over it; a new one takes them down. */
  const clip = useCallback((c: Clip) => { const s = cur.current, up = s && upNow(s), one = s && pickedShape(s); if (s && one) { const p = clipOnShape(s, one, c); cur.current = { ...s, ...p }; return update(p); } if (up?.clip?.id === c.id) change((x) => showLook(x, c, up.card ?? null)); else look(c); }, [change, look, update]);
  /** Put a saved file on a shape, in the show as it is now: other changes may have been made while it was saving. Dropped on a backdrop, or with no shapes at all, it plays as the band's. */
  const attach = useCallback((id: string, shape?: string, cell?: string, dropped = false): boolean => {
    const s = cur.current, x = s?.frames.surfaces.find((q) => q.id === shape); if (!s) return false;
    if (dropped && (x ? isBandShape(x) : !shape && !s.frames.surfaces.length)) { look({ id }); return true; }
    const p = x && attachTo(s, id, x.id, cell); if (!p) return false;
    cur.current = { ...s, ...p }; update(p); return true;
  }, [look, update]);
  const card = useCallback((c: Card | null) => change((s) => showCard(s, c)), [change]);
  const pad = useCallback((id: PadId, on: boolean) => { if (on && !cur.current?.frames.surfaces.length) look("party"); send({ type: "pad", id, on }); }, [look]);
  const rest = useCallback((mins: number | null) => change((s) => (mins ? startBreak(s, mins) : endBreak(s))), [change]);
  // the sensory space: changes of scene always fade, two seconds down and two up
  const setSensory = useCallback((p: Partial<Sensory>) => { const s = cur.current; if (s) play({ sensory: { ...s.sensory, ...p } }); }, [play]);
  const changing = useRef(0);
  const softly = useCallback((then: (s: Session) => void) => { forget(changing.current); send({ type: "fade", ms: 4000 }); changing.current = after(() => cur.current && then(cur.current), 2000); }, []);
  const room = useCallback((id: RoomId) => { clearTimers(); songRef.current.end(); softly((s) => play(roomOn(s, id, () => makeSurface("rect", rect(0, 0, 1, 1), "Sensory wall")))); }, [softly, play]);
  const quiet = useCallback((on: boolean) => softly((s) => play({ sensory: { ...s.sensory, on: true, quiet: on } })), [softly, play]);
  // soft notes: only this window plays them, whoever is touching
  useEffect(() => listen((m) => { if (m.type !== "touch") return; const s = cur.current?.sensory, id = m.id ?? "one"; if (m.on === false) noteLetGo(id); else if (s?.on && !s.quiet) playNote(id, m.x, comfort(s).sound); }), []);
  useEffect(() => onKick((v) => send({ type: "hit", v })), []);
  useEffect(() => setKickSense(session?.band?.sense), [session?.band?.sense]);

  const midi = useMidi(cur, update, (d) => {
    const s = cur.current; if (!s) return;
    if (d.act === "cue") { const f = findCue(s, d.id); if (f) goto(f.idx, 0, f.playing); }
    else if (d.act === "scene") startScene(d.id || null);
    else if (d.act === "pad") { pad(d.id, true); after(() => pad(d.id, false), d.id === "drop" ? 900 : d.id === "kick" ? 60 : 1800); } // MIDI lets go by itself
    else if (d.act === "blackout") blackout(!s.frames.blackout);
    else ({ go, back, stop, hold })[d.act]();
  });

  const performing = useRef(perform.on); performing.current = perform.on;
  useEffect(() => { if (perform.on && !songRef.current.running()) songRef.current.end(); }, [perform.on]); // a timeline left paused must not wake up mid-show

  // keyboard, Bluetooth page-turner pedals and presentation clickers (they send these keys)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return; // Cmd+S, Ctrl+B and the like belong to the browser
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
      // a button reached with the keyboard keeps Enter and Space for itself (one that was clicked lets go of them, below)
      if ((e.key === "Enter" || e.key === " ") && t?.closest?.("button, a, summary, [role=button]")) return;
      // in a sensory space Space is the one big button, which is what most adapted switches press
      if (e.key === " " && cur.current?.sensory?.on) { e.preventDefault(); if (!e.repeat) glow(true); return; }
      if (e.key === " " && !performing.current && songRef.current.loaded()) { e.preventDefault(); hold(); } // while editing, Space plays and pauses the song; in Perform it is always GO
      else if (e.key === " " || e.key === "ArrowRight" || e.key === "PageDown" || e.key === "Enter") { e.preventDefault(); go(); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); back(); }
      else if (e.key === "b" || e.key === "B") blackout(!cur.current?.frames.blackout);
      else if (e.key === "s" || e.key === "S") stop();
      else if (e.key === "h" || e.key === "H") hold();
      else if (PADS[+e.key - 1]) { if (!e.repeat) { down.add(e.key); pad(PADS[+e.key - 1].id, true); } }
    };
    let glowing = 0; const glow = (on: boolean) => { clearInterval(glowing); const tell = (v: boolean) => send({ type: "touch", id: "key-button", x: 0.5, y: 0.5, on: v }); if (on) { tell(true); glowing = window.setInterval(() => tell(true), 500); } else if (glowing) tell(false); if (!on) glowing = 0; };
    const down = new Set<string>(); // pads held on the keyboard
    const onUp = (e: KeyboardEvent) => { if (e.key === " ") glow(false); if (down.delete(e.key)) pad(PADS[+e.key - 1].id, false); };
    const letGo = () => { glow(false); down.forEach((k) => pad(PADS[+k - 1].id, false)); down.clear(); };
    const onClick = (e: MouseEvent) => { const a = document.activeElement as HTMLElement | null; if (e.detail > 0 && a?.closest("button, [role=button]")) a.blur(); };
    window.addEventListener("keyup", onUp); window.addEventListener("blur", letGo);
    window.addEventListener("keydown", onKey); window.addEventListener("click", onClick);
    return () => { letGo(); window.removeEventListener("keyup", onUp); window.removeEventListener("blur", letGo); window.removeEventListener("keydown", onKey); window.removeEventListener("click", onClick); };
  }, [go, back, blackout, stop, hold, pad]);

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
  useEffect(() => listen((m) => { if (m.type === "hello" && cur.current) { post({ type: "session", session: cur.current }); tellBeat(); } }), []);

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
      else if (c.cmd === "scene") (c.id ? startScene(c.id) : cancel({ playing: undefined, cueIdx: -1 }));
      else if (c.cmd === "blackout") blackout(c.on);
      else if (c.cmd === "bright") update({ output: { ...outputOf(s), brightness: c.v } });
      else if (c.cmd === "pad") { if (isPad(c.id)) pad(c.id, !!c.on); }
      else if (c.cmd === "look") { if (isLook(c.id)) look(c.id); }
      else if (c.cmd === "clip") { if (typeof c.id === "string" && c.id.length < 80) look({ id: c.id }); }
      else if (c.cmd === "card") card(cardsOf(s.band).find((x) => x.id === c.id) ?? null);
      else if (c.cmd === "say") { if (typeof c.words === "string" && c.words.trim()) card({ ...newCard(c.words.trim().slice(0, 240)), id: "message" }); }
      else if (c.cmd === "break") rest(c.mins && Number.isFinite(c.mins) ? Math.min(120, Math.max(1, c.mins)) : null);
      else if (c.cmd === "comfort") setSensory(safeComfort(c.p)); else if (c.cmd === "quiet") quiet(!!c.on);
      else if (c.cmd === "room") { if (isRoom(c.id)) room(c.id); }
      else if (c.cmd === "touch") { if (Number.isFinite(c.x) && Number.isFinite(c.y)) send({ type: "touch", x: c.x, y: c.y, id: `r${String(c.id ?? "").slice(0, 20)}`, on: c.on !== false }); }
      else if (c.cmd === "hum") { if (Number.isFinite(c.v)) send({ type: "hum", v: c.v }); }
      else if (c.cmd === "tap") { lineUp(); if (c.bpm && c.bpm >= 40 && c.bpm <= 240) play({ fx: { ...s.fx, bpm: Math.round(c.bpm) } }); }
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
    host.current.broadcast({ name: session.name, cues: cuesIn(session).map((c) => c.name), scenes: session.scenes?.map((x) => ({ id: x.id, name: x.name })), playing: session.playing, idx: session.cueIdx ?? -1, blackout: session.frames.blackout, brightness: outputOf(session).brightness, performing: perform.on, look: upNow(session).look, clip: upNow(session).clip?.id, card: upNow(session).card?.id, cards: cardsOf(session.band).map((c) => ({ id: c.id, words: fillWords(c.words, session.band ?? {}).split("\n")[0] })), breakEnd: session.band?.breakEnd, bpm: session.fx.bpm, sensory: session.sensory, timed: auto ? (auto.held !== undefined ? "held" : "on") : undefined });
  }, [session?.cues, session?.scenes, session?.playing, session?.cueIdx, session?.frames.blackout, session?.frames.surfaces, session?.output, session?.name, session?.band, session?.sensory, session?.fx.bpm, perform.on, status.remotes, auto]);

  useEffect(() => () => timers.current.forEach(forget), []);
  return { go, back, goto, stop, hold, cancel, auto, blackout, midi, song, startScene, look, tune, clip, attach, card, pad, rest, setSensory, room, quiet, remote: { on: remoteOn, setOn: setRemoteOn, code, newCode: () => setCode(newCode()), status } };
}
export type Live = ReturnType<typeof useLive>;
