// Cues as a grid of buttons, with scenes as tabs along the top. Tap a cue to play it; its ⋯ opens its settings;
// drag to reorder, or onto a tab to move it to that scene.
import { useEffect, useRef, useState } from "react";
import { Btn, NumberIn, Row, Seg, Slider, Toggle } from "../shell/ui";
import type { Cue, Session } from "../store/session";
import { isStopped } from "./cues";
import { addLook, addPage, COLOURS, copyCue, loopPage, moveCue, pagesOf, patchCue, removeCue, removePage, renamePage, updateLook, viewed, viewPage, type PageId } from "./pages";
import { addMark, setSong } from "./song";
import { SongLine } from "./SongLine";
import { takeThumb } from "./thumb";
import type { Auto, Live } from "./useLive";

const MODE_NAME: Record<string, string> = { frames: "Map", ghost: "Ghost", scene: "3D scene", fx: "FX", railway: "Railway" };
type Drag = { id: string; from: PageId; x: number; y: number; over?: string; tab?: PageId; line?: number };

export function CueDeck({ session, update, live, toast }: { session: Session; update: (p: Partial<Session>) => void; live: Live; toast: (m: string) => void }) {
  const pages = pagesOf(session), page = viewed(session), on = session.playing ?? null, at = session.cueIdx ?? -1;
  const playing = pages.find((p) => p.id === on)!, list = playing?.cues ?? [], here = on === page.id;
  const [open, setOpen] = useState<string | null>(null), [naming, setNaming] = useState(false);
  const sel = page.cues.find((c) => c.id === open);
  const cur = useRef(session); cur.current = session;
  const next = list.length ? list[(at + 1) % list.length] : null, nextIdx = list.length ? (at + 1) % list.length : -1;

  // ---- dragging: a mouse starts at once, a finger after a short hold, so the grid can still be scrolled
  const [drag, setDrag] = useState<Drag | null>(null);
  const d = useRef<Drag | null>(null), skip = useRef(false);
  const down = (e: React.PointerEvent, c: Cue) => {
    if (e.button || (e.target as Element).closest(".cue-more")) return;
    const start = { x: e.clientX, y: e.clientY }, mouse = e.pointerType === "mouse"; let lift = 0;
    skip.current = false;
    const begin = (x: number, y: number) => { d.current = { id: c.id, from: page.id, x, y }; skip.current = true; setDrag(d.current); navigator.vibrate?.(15); };
    const move = (ev: PointerEvent) => {
      if (!d.current) { if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 8) { if (mouse) begin(ev.clientX, ev.clientY); else clearTimeout(lift); } return; }
      const t = document.elementFromPoint(ev.clientX, ev.clientY), tab = t?.closest<HTMLElement>("[data-tab]"), over = t?.closest<HTMLElement>("[data-cue]"), line = t?.closest<HTMLElement>("[data-line]")?.getBoundingClientRect();
      d.current = { ...d.current, x: ev.clientX, y: ev.clientY, over: over?.dataset.cue, tab: tab ? tab.dataset.tab || null : undefined, line: line && Math.min(1, Math.max(0, (ev.clientX - line.left) / line.width)) }; setDrag(d.current);
    };
    const hold = (ev: TouchEvent) => { if (d.current) ev.preventDefault(); };
    const end = (ev: PointerEvent) => {
      clearTimeout(lift); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end); window.removeEventListener("touchmove", hold);
      const g = d.current; d.current = null; setDrag(null);
      if (!g || ev.type === "pointercancel") return;
      const s = cur.current;
      const song = pagesOf(s).find((p) => p.id === g.from)?.song;
      if (g.line !== undefined && song) update(setSong(s, g.from, addMark(song, g.id, g.line * song.dur).song));
      else if (g.tab !== undefined) { if (g.tab !== g.from) { update(moveCue(s, g.from, g.id, g.tab)); toast(`Moved to “${pagesOf(s).find((p) => p.id === g.tab)?.name}”`); } }
      else if (g.over === "end") update(moveCue(s, g.from, g.id, g.from));
      else if (g.over && g.over !== g.id) { // dropping on a later cue puts it after that one, so the last place can be reached
        const l = pagesOf(s).find((p) => p.id === g.from)!.cues, a = l.findIndex((x) => x.id === g.id), b = l.findIndex((x) => x.id === g.over);
        update(moveCue(s, g.from, g.id, g.from, a < b ? l[b + 1]?.id : g.over));
      }
    };
    if (!mouse) lift = window.setTimeout(() => begin(start.x, start.y), 350);
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end); window.addEventListener("touchmove", hold, { passive: false });
  };
  const play = (i: number) => { if (skip.current) { skip.current = false; return; } (document.activeElement as HTMLElement | null)?.blur(); /* so Space is GO again, not this cue */
    if (live.song.rec && live.song.running(page.id) && page.song) { const r = addMark(page.song, page.cues[i].id, live.song.pos()); update(setSong(session, page.id, r.song)); live.song.placed(r.id); }
    live.goto(i, 0, page.id);
  };
  const add = () => { const r = addLook(session, takeThumb(session), page.id); update(r.change); toast(`Saved as ${r.cue.name} in “${r.page.name}”`); };
  const edit = (p: Partial<Cue>) => sel && update(patchCue(session, page.id, sel.id, p));
  const ghost = drag && pages.flatMap((p) => p.cues).find((c) => c.id === drag.id);

  return (
    <div className={`deck ${page.song ? "has-song" : ""}`}>
      <div className="deck-tabs" role="tablist" aria-label="Scenes">
        {pages.map((p) => <button key={p.id ?? "main"} role="tab" aria-selected={p.id === page.id} data-tab={p.id ?? ""} className={`deck-tab ${p.id === page.id ? "sel" : ""} ${drag && drag.tab === p.id ? "drop" : ""}`}
          onClick={() => { if (p.id === page.id) setNaming(true); else { setNaming(false); setOpen(null); update(viewPage(session, p.id)); } }}>
          {p.id === on && at >= 0 && <i aria-label="Playing" />}{p.name || "Untitled"}<small>{p.cues.length}</small></button>)}
        <button className="deck-tab new" aria-label="New scene" onClick={() => { const r = addPage(session); update(r.change); setOpen(null); setNaming(true); }}>＋ Scene</button>
      </div>
      {naming && <div className="deck-edit">
        <input className="name-in" aria-label="Scene name" autoFocus onFocus={(e) => e.target.select()} value={page.name} onChange={(e) => update(renamePage(session, page.id, e.target.value))} onKeyDown={(e) => e.key === "Enter" && setNaming(false)} />
        <Toggle label="Loop this scene" tip="After the last timed cue, start again from the first. Good for an installation that runs on its own." value={page.loop} onChange={(v) => update(loopPage(session, page.id, v))} />
        <div className="btns"><Btn onClick={() => setNaming(false)}>Done</Btn>
          <Btn kind="danger" onClick={() => { const n = page.cues.length; if (n && !confirm(`Delete “${page.name}” and its ${n} cue${n === 1 ? "" : "s"}?`)) return; const c = removePage(session, page.id); setNaming(false); setOpen(null); if (here) live.cancel(c); else update(c); }}>{page.id === null ? "Clear this scene" : "Delete scene"}</Btn></div>
      </div>}

      <SongLine key={page.id ?? "main"} session={session} page={page} update={update} live={live} toast={toast} dropAt={drag?.line} />

      <div className="deck-grid">
        {page.cues.map((c, i) => {
          const lit = here && i === at;
          return <div key={c.id} data-cue={c.id} className={`cue-tile ${lit ? "on" : ""} ${here && i === nextIdx && !lit ? "next" : ""} ${drag?.id === c.id ? "lifted" : ""} ${drag && drag.over === c.id && drag.id !== c.id ? "drop" : ""} ${open === c.id ? "open" : ""}`} style={{ "--c": c.colour ?? COLOURS[0] } as React.CSSProperties}
            role="button" tabIndex={0} aria-label={`Play ${c.name}`} aria-pressed={lit} onPointerDown={(e) => down(e, c)} onClick={() => play(i)} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); live.goto(i, 0, page.id); } }} onContextMenu={(e) => { e.preventDefault(); if (!skip.current) setOpen(c.id); }}>
            <span className="cue-pic">{c.thumb ? <img src={c.thumb} alt="" draggable={false} /> : <em>{MODE_NAME[c.mode]}</em>}<b>{i + 1}</b>{!!c.hold && <u>{c.hold}s{c.end === "stop" ? " ■" : ""}</u>}</span>
            <span className="cue-label">{c.name || "Untitled"}</span>
            <button className="cue-more" aria-label={`Settings for ${c.name}`} aria-expanded={open === c.id} onClick={(e) => { e.stopPropagation(); setOpen(open === c.id ? null : c.id); }}>⋯</button>
            {lit && live.auto && <Bar auto={live.auto} />}
          </div>;
        })}
        <button className="cue-tile add" data-cue="end" onClick={add}><span>＋</span>Add this look</button>
      </div>
      {!page.cues.length && <p className="note">Set up a look on the Map, then tap <b>Add this look</b>. Each cue remembers what every shape shows, but not where the shapes are.</p>}

      {sel && <div className="deck-edit" key={sel.id}>
        <Row label="Name"><input className="name-in" aria-label="Cue name" value={sel.name} onChange={(e) => edit({ name: e.target.value })} /></Row>
        <Row label="Colour"><span className="deck-colours">{COLOURS.map((k) => <button key={k} className={`sw ${(sel.colour ?? COLOURS[0]) === k ? "on" : ""}`} style={{ background: k }} aria-label={`Colour ${k}`} onClick={() => edit({ colour: k })} />)}</span></Row>
        {!sel.steps && <>
          <Slider label="Fade" tip="How long it takes to fade through black into this cue. 0 cuts straight to it." value={sel.fade} min={0} max={5} step={0.25} format={(v) => (v ? `${v}s` : "Cut")} onChange={(fade) => edit({ fade })} />
          <div className="cue-hold"><Row label="Play for" tip="How long it stays on before moving on by itself. GO waits for you."><Seg value={[0, 5, 10, 30, 60].includes(sel.hold ?? 0) ? String(sel.hold ?? 0) : "x"} onChange={(v) => edit(+v ? { hold: +v } : { hold: undefined, end: undefined })} options={[{ id: "0", label: "GO" }, { id: "5", label: "5s" }, { id: "10", label: "10s" }, { id: "30", label: "30s" }, { id: "60", label: "60s" }]} /></Row></div>
          <NumberIn label="Exact time" value={sel.hold ?? 0} step={0.5} unit="s" onChange={(v) => edit(v > 0 ? { hold: v } : { hold: undefined, end: undefined })} />
          {!!sel.hold && <Row label="Then"><Seg value={sel.end ?? "next"} onChange={(v) => edit({ end: v === "stop" ? "stop" : undefined })} options={[{ id: "next", label: "Next cue" }, { id: "stop", label: "■ Stop" }]} /></Row>}
        </>}
        <div className="btns">
          <Btn kind="primary" onClick={() => { update(updateLook(session, page.id, sel.id, takeThumb(session))); toast(`${sel.name} now shows what's on screen`); }}>⟳ Save what's on screen here</Btn>
          <Btn onClick={() => update(copyCue(session, page.id, sel.id))}>Duplicate</Btn>
          <Btn kind="danger" onClick={() => { if (confirm(`Delete “${sel.name}”?`)) { update(removeCue(session, page.id, sel.id)); setOpen(null); } }}>Delete</Btn>
          <Btn onClick={() => setOpen(null)}>Done</Btn>
        </div>
      </div>}

      <div className="deck-go">
        <button className="back-btn" disabled={!list.length} onClick={live.back} aria-label="Back">◀</button>
        <button className="stop-btn" disabled={!list.length || isStopped(session)} onClick={live.stop} aria-label="Stop: fade to black">■</button>
        {live.auto && <button className="back-btn" onClick={live.hold} aria-label={live.auto.held !== undefined ? "Carry on" : "Hold this cue"}>{live.auto.held !== undefined ? "▶" : "❚❚"}</button>}
        <button className="go-btn" disabled={!list.length} onClick={live.go}>GO <small>{next ? `${here ? "" : `${playing.name}: `}${next.name}` : ""}</small></button>
      </div>
      {isStopped(session) && <div className="btns"><Btn onClick={() => live.blackout(false)}>Stopped and dark. Bring the picture back to edit</Btn></div>}
      {drag && ghost && <div className="cue-drag" style={{ left: drag.x, top: drag.y }}>{ghost.thumb ? <img src={ghost.thumb} alt="" /> : null}<span>{ghost.name}</span></div>}
    </div>
  );
}

/** The lit cue's time running down. */
function Bar({ auto }: { auto: Auto }) {
  const [now, setNow] = useState(performance.now());
  useEffect(() => { let r = 0; const tick = () => { setNow(performance.now()); r = requestAnimationFrame(tick); }; tick(); return () => cancelAnimationFrame(r); }, []);
  const left = auto.held ?? Math.max(0, auto.endsAt - now);
  return <span className="cue-bar"><span style={{ width: `${(left / auto.total) * 100}%` }} /></span>;
}
