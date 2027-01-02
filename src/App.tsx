import { useCallback, useEffect, useState } from "react";
import { Fab } from "./shell/Fab";
import { Sheet, useViewport } from "./shell/Sheet";
import { usePerform } from "./shell/perform";
import { sheetTop, type Snap } from "./shell/snap";
import { BAR, barFor, hasAdvanced, isPage, LABEL, toolStillFits, type BarItem, type Tab, type ToolId } from "./shell/tools";
import { Icon, Toolbar } from "./shell/Toolbar";
import { FxStepper } from "./shell/FxStepper";
import { keepBox, nudgeShape } from "./modes/frames/model";
import { useSession } from "./store/useSession";
import { newSession, type ModeId, type Session } from "./store/session";
import { MODES } from "./modes";
import { ShowPanel } from "./shell/ShowPanel";
import { ErrorBoundary } from "./shell/ErrorBoundary";
import { playEverything } from "./media/play";
import { useDrop } from "./shell/useDrop";
import { useLive, outputOf } from "./live/useLive";
import { Guides } from "./live/Guides";
import { OutputWrap } from "./live/OutputWrap";
import { BandPanel } from "./live/BandPanel";
import { SensoryPanel } from "./live/SensoryPanel";
import { Comfort } from "./live/Comfort";
import { CueDeck } from "./live/CueDeck";
import { HitPads } from "./live/HitPads";
import { useDesk } from "./shell/useDesk";
import { fitBox, layoutFor, panned, pictureShape, safeTop, WHOLE, ZOOMS, type Look } from "./shell/stageBox";
import { useSwipes } from "./shell/swipe";
import { Pic } from "./shell/Pic";
import { setPicture, useOutAspect, useProjector } from "./live/projector";
import { isPhone } from "./media/webcam";
import { OutputPanel } from "./live/LivePanel";
import { addLook, litCue, pagesOf, updateLook, viewed } from "./live/pages";
import { tidySongs } from "./live/tidySongs";
import { takeThumb } from "./live/thumb";
import { useCloseOnDoubleTap } from "./shell/doubleTap";
import { Brand } from "./shell/Brand";
import { ExitPerform } from "./shell/ExitPerform";
import { whenFirstSaved } from "./offline/offline";
import { LoopContext, useLoops } from "./media/useLoops";

export const seed = (m: ModeId): Session => Object.assign(newSession(m), ...MODES.map((d) => d.seed?.() ?? {}));

const MODE_NOTE: Partial<Record<ModeId, string>> = { frames: "Fit pictures and video onto real shapes", ghost: "Plan a Pepper's ghost: glass, sizes and sightlines" };

const middle = (c: { x: number; y: number }[]) => ({ x: c.reduce((a, p) => a + p.x / c.length, 0), y: c.reduce((a, p) => a + p.y / c.length, 0) });

export function App() {
  const [toastMsg, setToast] = useState<string | null>(null);
  const toast = useCallback((m: string) => { setToast(m); setTimeout(() => setToast((now) => (now === m ? null : now)), Math.max(3500, m.length * 60)); /* long messages stay up long enough to read */ }, []);
  const { session, update, play, replace, startBlank, undo, redo, canUndo, canRedo } = useSession(seed, toast);
  const [snap, setSnap] = useState<Snap>("hidden");
  const [tab, setTab] = useState<Tab>("frames");
  const [advanced, setAdvanced] = useState(() => localStorage.getItem("tf-advanced") === "1");
  const [focusRight, setFocusRight] = useState(false);
  const [tool, setTool] = useState<ToolId | null>(null);
  const [deckOpen, setDeckOpen] = useState(false);
  const [barHidden, setBarHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const { w: vw, h: vh } = useViewport(), [look, setLook] = useState<Look>(WHOLE);
  const perform = usePerform();
  const projecting = useProjector(), out = useOutAspect(), deskSet = useDesk(), desk = deskSet.on && !perform.on;
  const live = useLive(session, update, perform, { undo, redo, canUndo, canRedo, play });
  const dropMsg = useDrop(session, live, !perform.on, toast);
  useLoops(session);
  useEffect(() => whenFirstSaved(() => toast("Saved on this device. It now opens with no internet.")), [toast]);

  useEffect(() => { if (session) setTab((t) => (t === "show" || t === "live" || t === "out" ? t : session.mode)); }, [session?.mode]);
  useEffect(() => { localStorage.setItem("tf-advanced", advanced ? "1" : "0"); }, [advanced]);
  useEffect(() => { window.addEventListener("pointerdown", playEverything); return () => window.removeEventListener("pointerdown", playEverything); }, []);

  // the measuring lines must never end up in a show
  useEffect(() => { if (perform.on && session && (session.frames.ruler || session.output?.guides)) update({ frames: { ...session.frames, ruler: undefined }, ...(session.output ? { output: { ...session.output, guides: false } } : {}) }); }, [perform.on]);

  // zoomed in on an upright phone: go to whichever shape is picked
  const picked = session?.frames.surfaces.find((s) => s.id === session.frames.sel);
  useEffect(() => { if (picked && look.zoom > 1) setLook((l) => ({ ...l, ...middle(picked.corners) })); }, [picked?.id]);
  // one phone can run the whole show: nothing needs to be on the picture
  useSwipes(perform.on, (s) => (s === "next" ? live.go() : s === "back" ? live.back() : live.blackout(s === "dark")));

  const close = () => { setSnap("hidden"); if (session) setTab(session.mode); };
  // on a phone the timeline and the cue buttons only fit together with the panel fully open
  const songUp = !!session && tab === "live" && tool === "panel" && snap !== "hidden" && !!viewed(session).song;
  useEffect(() => { if (songUp && innerWidth < 620) setSnap("full"); }, [songUp]);
  useEffect(() => { if (session) tidySongs(session); }, [!session]);
  const bar = session ? barFor(session) : "idle";
  useCloseOnDoubleTap(snap !== "hidden" && !desk && !perform.on && bar !== "draw" && bar !== "pick", close);
  // letting go of a shape closes its tools, and picking one closes the Add and Backdrop panels
  useEffect(() => { if (tool && snap !== "hidden" && !toolStillFits(tool, bar)) close(); }, [tool, bar, snap]);

  if (!session) return <div className="stage" />;
  const def = MODES.find((m) => m.id === session.mode)!;
  const f0 = session.frames;
  const open = (t: ToolId) => { setTool(t); setSnap(snap === "full" ? "full" : "peek"); setBarHidden(false); };
  const onMap = session.mode === "frames", o = outputOf(session), onCues = tool === "panel" && tab === "live", turned = o.rotate === 90 || o.rotate === 270;
  // the picture keeps the shape it's projected in, however the phone is held and whatever is open
  const shape = pictureShape(out, isPhone(), projecting, o.tall), lay = layoutFor(vw, vh, snap === "hidden" ? null : sheetTop(snap, vh), safeTop(), barHidden, !onCues);
  setPicture(shape);
  const upright = vh >= vw, room = perform.on ? { left: 0, top: 0, width: vw, height: vh } : lay.area, fills = Math.abs(vw / vh / shape - 1) < 0.04 && room.width === vw && room.height === vh;
  const zoom = upright && !perform.on ? look : WHOLE;
  const box = !onMap ? undefined : desk ? deskSet.box(true, false) : fills || (perform.on && turned) ? undefined : fitBox(room, shape, zoom);
  const toolsAt = desk || !onMap || !upright || !box ? undefined : lay.tools ? { x: vw / 2, y: Math.min(room.top + room.height, box.top + box.height) + 32 } : null;
  // on a laptop something is always open: what was picked, or what suits what's selected
  const shut = snap === "hidden" || !tool, shown: ToolId | null = !desk || !shut ? tool : f0.fronting ? "backdrop" : bar === "shape" || bar === "corner" || bar === "draw" ? (f0.maskDraft ? "mask" : f0.sel ? "media" : "add") : bar === "other" ? "panel" : f0.surfaces.length ? "more" : "add";
  const props = { session, update, live, advanced, perform: perform.on, toast, setFocusRight, setBusy, section: shown, sheetTop: snap === "peek" && !desk && !onMap ? sheetTop(snap, vh) : undefined, toolsAt, topClear: desk ? 0 : Math.max(0, 62 - (box?.top ?? 0)),
    onPan: zoom.zoom > 1 && box ? (dx: number, dy: number) => setLook((l) => panned(room, shape, l, dx, dy)) : undefined, hideTools: desk ? undefined : () => { close(); setBarHidden(true); }, openTool: (t: ToolId) => open(t),
    openSheet: () => open(session.mode === "frames" ? "more" : "panel"), peekSheet: close, closeSheet: close };
  const panelDef = tab === "show" || tab === "live" || tab === "out" ? null : MODES.find((m) => m.id === tab)!;

  const toPage = (t: "band" | "sensory") => { if (!onMap) { update({ mode: "frames" }); setTab("frames"); } open(t); };
  const pickTab = (t: Tab) => {
    setTab(t);
    if (t === "show" || t === "live" || t === "out") return open("panel");
    if (t !== session.mode) update({ mode: t });
    setSnap("hidden");
  };
  const onBlank = async () => {
    const r = await startBlank();
    if (r === "failed") return toast("Couldn't save this show, so it's still open. The device may be out of storage.");
    setTab("frames"); setSnap("hidden"); setBarHidden(false);
    toast(r === "new" ? "Blank show ready. Your last one is in Shows." : "This show is already blank.");
  };
  const f = session.frames;
  const onItem = (i: BarItem) => {
    if (i === "undo") return undo();
    if (i === "redo") return redo();
    if (i === "cancel") return update({ frames: { ...f, shapeDraft: undefined, maskDraft: undefined } });
    if (i === "corner-done") return update({ frames: { ...f, selCorner: undefined } });
    if (tool === i && snap !== "hidden" && !desk) return close();
    if (tab === "show" || tab === "live" || tab === "out") setTab(session.mode);
    open(i as ToolId);
  };
  const onNudge = (dx: number, dy: number) => {
    const s = f.surfaces.find((x) => x.id === f.sel);
    if (s?.locked) return toast("This shape is locked. Unlock it in Shapes.");
    if (s) update({ frames: { ...f, surfaces: keepBox(f.surfaces, f.surfaces.map((x) => (x.id === s.id ? nudgeShape(x, f.selCorner, dx, dy) : x))) } });
  };
  const litNow = litCue(session), nCues = (session.cues?.length ?? 0) + (session.scenes ?? []).reduce((a, x) => a + x.cues.length, 0);
  const onAddCue = () => { const r = addLook(session, takeThumb(session)); update(r.change); toast(`Saved as ${r.cue.name} in “${r.page.name}”`); };
  const cuesOpen = !desk && snap !== "hidden" && tool === "panel" && tab === "live"; // the cue screen needs the room
  const tabs: { id: Tab; name: string; note: string }[] = [
    ...MODES.map((m) => ({ id: m.id, name: m.name, note: MODE_NOTE[m.id] ?? "" })),
    { id: "live", name: "Cues", note: "Saved looks, scenes, songs and GO" }, { id: "out", name: "Output", note: isPhone() ? "Brightness, flip, remote, MIDI" : "Projector, remote, MIDI" }, { id: "show", name: "Shows", note: "Save, open and start new shows" },
  ];
  const title = shown === "panel" ? (tabs.find((t) => t.id === (tab === "live" && desk ? "out" : tab))?.name ?? def.name) : shown ? LABEL[shown] : "Controls";

  const body = <>
        {shown === "modes" && <div className="mode-list">
          <div className="brand wide"><Brand /></div>
          <button className="new-blank" onClick={onBlank}><b>＋ New blank show</b><small>Saves this one first</small></button>
          {tabs.map((t) => <button key={t.id} className={t.id === session.mode ? "on" : ""} aria-current={t.id === session.mode ? "page" : undefined} onClick={() => pickTab(t.id)}><b>{t.name}</b><small>{t.note}</small></button>)}
          <button onClick={() => toPage("band")}><b>Band</b><small>Looks, words and big moments for the night</small></button>
          <button onClick={() => toPage("sensory")}><b>Sensory</b><small>A calm space someone can control themselves</small></button>
        </div>}
        {shown === "band" && <BandPanel session={session} update={update} live={live} toast={toast} pads={!desk} />}
        {shown === "sensory" && <SensoryPanel session={session} update={update} live={live} toast={toast} dock={desk} />}
        <div hidden={shown === "modes" || shown === "band" || shown === "sensory"}>
          {panelDef ? <panelDef.Panel {...props} /> : tab === "live" && !desk ? <CueDeck session={session} update={update} live={live} toast={toast} /> : tab === "live" || tab === "out" ? <OutputPanel dock={desk} session={session} update={update} live={live} toast={toast} /> : <ShowPanel session={session} replace={replace} startBlank={onBlank} update={update} toast={toast} />}
        </div>
  </>;
  const place = shut ? (onMap ? "map" : "ghost") : shown === "band" || shown === "sensory" ? shown : shown === "panel" && tab === "show" ? "show" : shown === "panel" && (tab === "live" || tab === "out") ? "out" : onMap ? "map" : "ghost";
  const toMap = () => { if (session.mode !== "frames") update({ mode: "frames" }); setTab("frames"); setSnap("hidden"); setTool(null); };
  const tools = session.mode === "frames" ? BAR[bar === "corner" || bar === "draw" && f0.sel ? "shape" : bar === "shape" ? "shape" : "idle"].filter((i) => !["undo", "redo"].includes(i)).flatMap((i): BarItem[] => (i === "more" && f0.sel ? ["shapes", "more"] : [i])) : [];
  const ready = session.mode !== "frames" || f.surfaces.length > 0; // nothing to perform yet: the next step is Add
  // the laptop's bottom row stays slim until there are cues, and only Band and Sensory put anything beside them
  const hasShow = pagesOf(session).some((p) => p.cues.length || p.song) || !!session.scenes?.length;
  const calm = !!session.sensory?.on || place === "sensory", pads = !calm && place === "band", slim = !calm && !hasShow && !deckOpen;
  if (desk && onMap) Object.assign(box!, deskSet.box(true, slim));
  const page = !shut && isPage(tool, tab);
  const advBtn = hasAdvanced(shown, tab, session) && <button className={`adv-btn ${advanced ? "on" : ""}`} role="switch" aria-checked={advanced} onPointerDown={(e) => e.stopPropagation()} onClick={() => setAdvanced(!advanced)} title="Show every setting">{advanced ? "Advanced ✓" : "Advanced"}</button>;
  const here = page && tool !== "modes" ? title : def.name;
  const goPerform = () => { close(); perform.enter(); playEverything(); };

  return (
    <LoopContext value={{ session, update }}>
    <div className={perform.on ? "perform" : desk ? `desk ${slim ? "slim" : ""}` : ""}>
      {/* The empty space round the picture lets go of a shape, the same as tapping empty space in it. */}
      {!perform.on && onMap && box && <div className="beside" onPointerDown={() => { const f = session.frames; if (f.sel && !f.picking && !f.fronting && !f.shapeDraft && !f.maskDraft) update({ frames: { ...f, sel: undefined, selCorner: undefined, selCell: undefined, selMask: undefined } }); }} />}
      <OutputWrap o={outputOf(session)} active={perform.on} blackout={session.frames.blackout} box={desk && !onMap ? deskSet.box(false, slim) : box}>
        <ErrorBoundary resetKey={session.mode}><def.Stage {...props} /></ErrorBoundary>
        {perform.on && session.output?.guides && session.mode === "frames" && !session.frames.ruler && <Guides s={session} />}
      </OutputWrap>
      {perform.on && <ExitPerform awake={perform.awake} touch={isPhone()} onExit={perform.exit} />}
      {perform.on && <div className={`perform-hint ${isPhone() ? "touch" : ""}`}>{isPhone() ? <>{nCues > 0 && <>Swipe sideways for the next cue<br /></>}Swipe down for black, up to bring it back{upright && !o.tall && onMap && <><br />Turn your phone sideways to fill the screen</>}</> : "Esc or ✕ to exit"}</div>}
      {desk && <>
        <aside className="desk-left" aria-label="Controls">
          <h1 className="brand"><Brand /></h1>
          <nav className="desk-places" aria-label="Parts of the app">
            <button className={place === "map" ? "on" : ""} aria-pressed={place === "map"} onClick={toMap}>Map</button>
            <button className={place === "band" ? "on" : ""} aria-pressed={place === "band"} onClick={() => toPage("band")}>Band</button>
            <button className={place === "sensory" ? "on" : ""} aria-pressed={place === "sensory"} onClick={() => toPage("sensory")}>Sensory</button>
            <button className={place === "ghost" ? "on" : ""} aria-pressed={place === "ghost"} onClick={() => pickTab("ghost")}>Ghost</button>
            <button className={place === "out" ? "on" : ""} aria-pressed={place === "out"} onClick={() => pickTab("out")}>Output</button>
            <button className={place === "show" ? "on" : ""} aria-pressed={place === "show"} onClick={() => pickTab("show")}>Shows</button>
          </nav>
          {place === "map" && <div className="desk-tools" role="toolbar" aria-label={f0.sel ? "Shape tools" : "Tools"}>{tools.map((i) => <button key={i} className={shown === i ? "on" : ""} aria-pressed={shown === i} onClick={() => onItem(i)}><Icon id={i} />{LABEL[i]}</button>)}</div>}
          <div className="sheet-head"><h2>{title}</h2>{advBtn}</div>
          <div className="sheet-body" key={shown ?? ""}>{body}</div>
        </aside>
        <div className="desk-bar" role="toolbar" aria-label="Picture">
          <button disabled={!canUndo} onClick={undo}><Icon id="undo" />Undo</button><button disabled={!canRedo} onClick={redo}><Icon id="redo" />Redo</button>
          {bar === "shape" && !f.selMask && !f.blackout && <FxStepper f={f} busy={false} onChange={(frames) => update({ frames })} onOpen={() => open("media")} />}
          {(bar === "corner" || bar === "draw") && <Toolbar hide={["undo"]} bar={bar} tool={null} busy={false} empty={false} canUndo={canUndo} canRedo={canRedo} onItem={onItem} onNudge={onNudge} />}
          <span className="gap" />
          <button onClick={() => deskSet.set(false)} title="The picture fills the window, with menus that open over it">Big picture</button>
          <button className={f.blackout ? "warn-on" : ""} aria-pressed={f.blackout} onClick={() => live.blackout(!f.blackout)}>Blackout</button>
          <button className={projecting ? "lit" : ""} onClick={() => pickTab("out")}><Icon id="projector" />{projecting ? "Projector on" : "Projector"}</button>
          <button className={ready ? "main" : ""} onClick={goPerform}><Icon id="perform" />Perform</button>
        </div>
        <section className={`desk-bottom ${calm || pads ? "" : "solo"}`} aria-label="Show controls">
          {slim ? <div className="desk-slim"><b>Cues</b>{!pads && <span>Save what's on screen as a button, ready for the show.</span>}{pads && <i />}
            {pads && <HitPads hit={live.pad} slim />}
            <button className="btn" disabled={!f.surfaces.length} onClick={onAddCue}>＋ Save cue</button><button className="btn" onClick={() => setDeckOpen(true)}>Open cues</button></div> : <>
          <div className="desk-deck">{deckOpen && !hasShow && <button className="mode-btn upd" onClick={() => setDeckOpen(false)}>Hide cues</button>}{litNow?.changed && <button className="mode-btn upd" onClick={() => { update(updateLook(session, litNow.page.id, litNow.cue.id, takeThumb(session))); toast(`${litNow.cue.name} updated to what's on screen`); }}>⟳ Update {litNow.cue.name}</button>}<CueDeck session={session} update={update} live={live} toast={toast} /></div>
          {(calm || pads) && <div className="desk-play">{calm ? <Comfort s={session.sensory} onChange={live.setSensory} onQuiet={live.quiet} /> : <HitPads hit={live.pad} />}</div>}</>}
        </section>
      </>}
      {!perform.on && !desk && <>
        <div className={`topbar ${busy ? "busy" : ""} ${snap !== "hidden" ? "panel-open" : ""}`} style={lay.side ? { right: lay.side + 12 } : undefined}>
          <button className="mode-btn" aria-label={`${here}. Go to another part of the app`} aria-expanded={tool === "modes" && snap !== "hidden"} onClick={() => (tool === "modes" && snap !== "hidden" ? close() : open("modes"))}><Icon id="modes" />{here}</button>
          {!barHidden && bar !== "draw" && bar !== "pick" && session.mode === "frames" && (snap === "hidden" || tab !== "live") && <div className="cue-quick">
            <button className={`mode-btn ${litNow ? "live-on" : ""}`} aria-label="Open cues and scenes" onClick={() => pickTab("live")}>Cues{nCues > 0 && <small>{nCues}</small>}</button>
            {litNow?.changed && <button className="mode-btn upd" onClick={() => { update(updateLook(session, litNow.page.id, litNow.cue.id, takeThumb(session))); toast(`${litNow.cue.name} updated to what's on screen`); }}>⟳ Update {litNow.cue.name}</button>}
            <button className="mode-btn add-cue" disabled={!f.surfaces.length} onClick={onAddCue}>＋ Save cue</button>
          </div>}
          {!isPhone() && !barHidden && snap === "hidden" && bar !== "draw" && bar !== "pick" && <button className={`mode-btn to-right ${projecting ? "live-on" : ""}`} onClick={() => pickTab("out")}><Icon id="projector" />{projecting ? "Projector on" : "Projector"}</button>}
          {deskSet.fits && snap === "hidden" && <button className="mode-btn" onClick={() => deskSet.set(true)}>Show panels</button>}
          {!barHidden && !cuesOpen && bar !== "draw" && bar !== "pick" && <button className={`mode-btn go-perform ${ready ? "main" : ""}`} onClick={goPerform}><Icon id="perform" />Perform</button>}
          {f.blackout && session.mode === "frames" && <button className="mode-btn dark-on" onClick={() => live.blackout(false)}>End blackout</button>}
        </div>
        {toolsAt && onMap && f.surfaces.length > 0 && bar !== "pick" && !busy && <button className={`zoom-btn ${look.zoom > 1 ? "on" : ""}`} style={{ top: toolsAt.y }} aria-label={`Zoom: ${look.zoom} times. Tap to change`} onClick={() => setLook((l) => { const z = ZOOMS[(ZOOMS.indexOf(l.zoom) + 1) % ZOOMS.length]; return { zoom: z, ...(picked ? middle(picked.corners) : z === 1 ? { x: 0.5, y: 0.5 } : { x: l.x, y: l.y }) }; })}><Pic id="zoom" size={18} />{look.zoom}×</button>}
        {bar === "shape" && !barHidden && snap === "hidden" && !f.selMask && !f.blackout && <FxStepper f={f} busy={busy} onChange={(frames) => update({ frames })} onOpen={() => onItem("media")} />}
        {barHidden && bar !== "draw" ? <Fab onClick={() => setBarHidden(false)} left={focusRight} />
          : !page && <Toolbar bar={bar} tool={snap === "hidden" ? null : tool} busy={busy} empty={!f.surfaces.length} canUndo={canUndo} canRedo={canRedo} onItem={onItem} onNudge={onNudge} />}
      </>}
      {!desk && <Sheet snap={snap} onSnap={(s) => (s === "hidden" ? close() : setSnap(s))} label={title} side={lay.side || undefined} wide={onCues} bare={isPage(tool, tab)} header={
        <div className="sheet-head">
          <h2>{title}</h2>
          {isPage(tool, tab) && tool !== "modes" && <button className="adv-btn" disabled={!canUndo} onPointerDown={(e) => e.stopPropagation()} onClick={undo}>Undo</button>}
          {cuesOpen && <><button className="adv-btn" onPointerDown={(e) => e.stopPropagation()} onClick={() => { close(); perform.enter(); playEverything(); }}>▶ Perform</button></>}
          {advBtn}
          <button className="icon-btn" aria-label="Close" onPointerDown={(e) => e.stopPropagation()} onClick={close}>✕</button>
        </div>
      }>
        {body}
      </Sheet>}
      {dropMsg && <div className="drop-msg" role="status">{dropMsg}</div>}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </div>
    </LoopContext>
  );
}
