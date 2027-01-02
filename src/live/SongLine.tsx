// The song timeline: waveform on top, placed cues underneath, like one track in a music program.
import { Pic } from "../shell/Pic";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Btn, Row, Slider } from "../shell/ui";
import { addMedia, listMedia, mediaInfo } from "../store/db";
import type { Session, Song } from "../store/session";
import type { Page } from "./pages";
import { blocks, clock, dropMark, moveMark, readClock, readSong, ruler, setSong, snapped } from "./song";
import type { Live } from "./useLive";

type Props = { session: Session; page: Page; update: (p: Partial<Session>) => void; live: Live; toast: (m: string) => void; /** Where a dragged cue would land, 0 to 1. */ dropAt?: number };

/** A time you can type as 1:23.4. */
function ClockIn({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  const done = () => { const v = text === null ? null : readClock(text); if (v !== null) onChange(v); setText(null); };
  return <input className="num clock" aria-label={label} inputMode="text" value={text ?? clock(value)} onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} onBlur={done} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />;
}

export function SongLine({ session, page, update, live, toast, dropAt }: Props) {
  const song = page.song, file = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), [asking, setAsking] = useState(false), [setup, setSetup] = useState(false);
  const put = (s?: Song) => update(setSong(session, page.id, s));
  const pick = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try {
      const { dur, peaks } = await readSong(f);
      const had = (await listMedia()).find((m) => m.kind === "audio" && m.size === f.size && m.name === f.name.replace(/\.[^.]+$/, ""));
      const m = had ?? await addMedia(f, false, "audio");
      if (live.song.state?.page === page.id) live.song.end();
      put({ ...(song ?? { marks: [] }), mediaId: m.id, name: m.name, dur, peaks }); setSetup(false);
      toast(`“${m.name}” added. Drag cues onto it, or press Record and tap them as it plays.`);
    } catch (e) {
      toast((e as Error)?.name === "MediaTooBig" ? (e as Error).message : (e as Error)?.name === "QuotaExceededError" ? "This device is out of storage." : `Couldn't read ${f.name}. Try an MP3, M4A or WAV file.`);
    }
    setBusy(false);
  };
  const input = <input ref={file} type="file" accept="audio/*,.mp3,.m4a,.wav,.aac,.flac,.ogg" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; pick(f); }} />;
  if (!song) return <div className="song-add">{input}
    <button aria-expanded={asking} onClick={() => setAsking(!asking)} disabled={busy}><Pic id="note" size={18} /> {busy ? "Reading the song…" : "Add a song"}</button>
    {asking && <div className="song-ask"><button onClick={() => file.current?.click()} disabled={busy}>Choose a song file</button><button onClick={() => put({ name: "No song file", dur: 180, marks: [] })}>Blank timeline, no song</button></div>}</div>;
  return <>{input}<Line {...{ session, page, update, live, toast, dropAt, song, put, setup, setSetup }} onFile={() => file.current?.click()} busy={busy} /></>;
}

function Line({ page, live, toast, dropAt, song, put, setup, setSetup, onFile, busy }: Props & { song: Song; put: (s?: Song) => void; setup: boolean; setSetup: (v: boolean) => void; onFile: () => void; busy: boolean }) {
  const S = live.song, mine = S.state?.page === page.id, playing = mine && S.state!.playing, silent = mine && S.state!.silent && playing;
  const box = useRef<HTMLDivElement>(null), lane = useRef<HTMLDivElement>(null), head = useRef<HTMLDivElement>(null), time = useRef<HTMLSpanElement>(null);
  const [zoom, setZoom] = useState(1), [wide, setWide] = useState(600), [sel, setSel] = useState<string | null>(null);
  const [held, setHeld] = useState<{ id: string; at: number } | null>(null);
  const [missing, setMissing] = useState(false);
  const bs = blocks(held ? { ...page, song: moveMark(song, held.id, held.at) } : page), W = wide * zoom, x = (t: number) => `${(t / song.dur) * 100}%`;
  const picked = bs.find((b) => b.mark.id === sel);
  useLayoutEffect(() => { const ro = new ResizeObserver(([e]) => setWide(e.contentRect.width)); ro.observe(box.current!); return () => ro.disconnect(); }, []);
  useEffect(() => { let over = false; setMissing(false); if (song.mediaId) mediaInfo(song.mediaId).then((m) => !over && setMissing(!m)); return () => { over = true; }; }, [song.mediaId]);
  useEffect(() => { // the playhead moves without redrawing everything
    let r = 0;
    const tick = () => {
      const t = mine ? S.pos() : 0, f = Math.min(1, t / song.dur), b = box.current;
      if (head.current) head.current.style.left = `${f * 100}%`;
      if (time.current) time.current.textContent = clock(t);
      if (b && playing && zoom > 1) { const at = f * b.scrollWidth - b.scrollLeft; if (at > b.clientWidth * 0.85 || at < 0) b.scrollLeft = f * b.scrollWidth - b.clientWidth * 0.15; }
      if (playing) r = requestAnimationFrame(tick);
    };
    tick(); return () => cancelAnimationFrame(r);
  }, [mine, playing, S.state, song.dur, zoom, wide, page.id]);
  const timeAt = (cx: number) => { const q = lane.current!.getBoundingClientRect(); return Math.min(song.dur, Math.max(0, ((cx - q.left) / q.width) * song.dur)); };
  const follow = (e: React.PointerEvent, move: (e: PointerEvent) => void, up: (e: PointerEvent) => void) => {
    const end = (ev: PointerEvent) => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end); up(ev); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  };
  const scrub = (e: React.PointerEvent) => {
    if (e.button) return; const go = (cx: number) => { S.seek(page.id, timeAt(cx)); if (time.current) time.current.textContent = clock(timeAt(cx)); if (head.current) head.current.style.left = x(timeAt(cx)); };
    go(e.clientX); let last = 0; follow(e, (ev) => { if (ev.timeStamp - last > 60) { last = ev.timeStamp; go(ev.clientX); } }, (ev) => ev.type === "pointerup" && go(ev.clientX));
  };
  const grab = (e: React.PointerEvent, id: string, at: number) => {
    if (e.button) return; e.stopPropagation();
    const off = timeAt(e.clientX) - at, sx = e.clientX; let now: number | null = null;
    follow(e, (ev) => { if (now === null && Math.abs(ev.clientX - sx) < 4) return; now = snapped(timeAt(ev.clientX) - off, mine ? [S.pos(), 0] : [0], (7 / W) * song.dur); now = Math.min(song.dur - 0.1, Math.max(0, now)); setHeld({ id, at: now }); },
      (ev) => { setHeld(null); if (now !== null && ev.type === "pointerup") put(moveMark(song, id, now)); else if (ev.type === "pointerup") setSel(sel === id ? null : id); });
  };
  const start = async () => {
    if (playing) return S.pause();
    const r = await S.play(page.id);
    if (r === "missing") toast("The song file isn't on this device, so the cues are running without sound."); if (r === "blocked") toast("The browser wouldn't play the sound, so the cues are running without it.");
  };
  const N = song.peaks?.length ?? 0;
  return (
    <div className="song">
      <div className="song-bar">
        <button className={`song-play ${playing ? "on" : ""}`} onClick={start} aria-label={playing ? "Pause the song" : "Play the song"}>{playing ? "❚❚" : "▶"}</button>
        <button className="song-btn" onClick={() => { if (playing) S.play(page.id, { from: 0, silent }); else S.seek(page.id, 0); }} aria-label="Back to the start">⏮</button>
        <button className={`song-btn rec ${S.rec && mine ? "on" : ""}`} aria-pressed={S.rec && mine} disabled={!page.cues.length} onClick={() => { const on = !(S.rec && mine); S.setRec(on); if (on && !playing) { S.play(page.id).then(() => S.setRec(true)); } }}>● {S.rec && mine ? "Recording" : "Record"}</button>
        <span className="song-time"><b ref={time}>0:00.0</b> / {clock(song.dur)}</span>
        <span className="song-name">{song.name}{silent ? " · silent" : ""}</span>
        <button className="song-btn zoom" disabled={zoom <= 1} onClick={() => setZoom(zoom / 2)} aria-label="Zoom out">−</button>
        <button className="song-btn" disabled={zoom >= 16} onClick={() => setZoom(zoom * 2)} aria-label="Zoom in">＋</button>
        <button className="song-btn" aria-expanded={setup} aria-label="Song settings" onClick={() => setSetup(!setup)}>⋯</button>
      </div>
      <div className="song-box" ref={box}>
        <div className={`song-lane ${dropAt !== undefined ? "drop" : ""}`} ref={lane} data-line style={{ width: W }}>
          <div className="song-ruler">{ruler(song.dur, W).map((t) => <span key={t} style={{ left: x(t) }}>{clock(t).replace(/\.0$/, "")}</span>)}</div>
          <div className="song-wave" onPointerDown={scrub}>{N > 0 ? <svg viewBox={`0 0 ${N} 200`} preserveAspectRatio="none" aria-hidden><path d={song.peaks!.map((p, i) => `M${i + 0.5} ${100 - Math.max(1, p)}V${100 + Math.max(1, p)}`).join("")} stroke="currentColor" strokeWidth="0.8" /></svg> : <em>No song file. The time still runs.</em>}</div>
          <div className="song-track">
            {bs.map((b) => <button key={b.mark.id} className={`song-block ${sel === b.mark.id ? "sel" : ""} ${held?.id === b.mark.id ? "held" : ""}`} style={{ left: x(b.mark.at), width: `calc(${x(b.end - b.mark.at)} - 2px)`, "--c": b.cue.colour ?? "#f5b04c" } as React.CSSProperties}
              aria-label={`${b.cue.name} at ${clock(b.mark.at)}`} onPointerDown={(e) => grab(e, b.mark.id, b.mark.at)}
              onKeyDown={(e) => { const d = e.key === "ArrowLeft" ? -0.1 : e.key === "ArrowRight" ? 0.1 : 0; if (d) { e.preventDefault(); e.stopPropagation(); put(moveMark(song, b.mark.id, b.mark.at + d)); } else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setSel(b.mark.id); } else if (e.key === "Delete" || e.key === "Backspace") put(dropMark(song, b.mark.id)); }}>
              {b.cue.thumb && <img src={b.cue.thumb} alt="" draggable={false} />}<span>{held?.id === b.mark.id ? clock(held.at) : b.cue.name}</span></button>)}
            {!bs.length && <em>Drag a cue here</em>}
          </div>
          {dropAt !== undefined && <div className="song-drop" style={{ left: `${dropAt * 100}%` }}><b>{clock(dropAt * song.dur)}</b></div>}
          <div className="song-head" ref={head} />
        </div>
      </div>
      {S.rec && mine && <p className="song-hint">Recording: tap a cue below at the moment you want it.</p>}
      {missing && <p className="warn">⚠ The song file isn't on this device. Its cues still run when MIDI starts them. Add the file again to hear it here.</p>}
      {picked && <div className="song-pick"><b>{picked.cue.name}</b> lands at <ClockIn label={`When ${picked.cue.name} lands`} value={picked.mark.at} onChange={(v) => put(moveMark(song, picked.mark.id, v))} />
        <Btn onClick={() => S.seek(page.id, Math.max(0, picked.mark.at))}>Go there</Btn>{mine && <Btn onClick={() => put(moveMark(song, picked.mark.id, S.pos()))}>Move to playhead</Btn>}
        <Btn kind="danger" onClick={() => { put(dropMark(song, picked.mark.id)); setSel(null); }}>Take off</Btn></div>}
      {setup && <div className="deck-edit">
        {!song.mediaId && <Row label="Length"><ClockIn label="Timeline length" value={song.dur} onChange={(v) => v >= 1 && put({ ...song, dur: v })} /></Row>}
        <Slider label="Line up with MIDI" tip="Only when MIDI starts the song. If the visuals trail behind the music, move this to the right so they come sooner. If they're early, move it left." value={song.early ?? 0} min={-2} max={2} step={0.05} format={(v) => (Math.abs(v) < 0.01 ? "Together" : v > 0 ? `${v.toFixed(2)}s sooner` : `${(-v).toFixed(2)}s later`)} onChange={(v) => put({ ...song, early: Math.abs(v) < 0.01 ? undefined : v })} />
        <div className="btns"><Btn onClick={() => S.play(page.id, { from: 0, silent: true })}>Test silently, as MIDI would</Btn><Btn disabled={busy} onClick={onFile}>{song.mediaId ? "Swap the song file" : "Add a song file"}</Btn>
          <Btn kind="danger" onClick={() => { if (bs.length && !confirm("Remove the song and its timeline? Your cues stay.")) return; if (mine) S.end(); setSetup(false); put(undefined); }}>Remove the song</Btn></div>
      </div>}
    </div>
  );
}
