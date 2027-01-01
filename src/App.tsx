import { useCallback, useEffect, useState } from "react";
import { Fab } from "./shell/Fab";
import { Sheet, useViewportH } from "./shell/Sheet";
import { usePerform } from "./shell/perform";
import { sheetTop, type Snap } from "./shell/snap";
import { barFor, LABEL, toolStillFits, type BarItem, type ToolId } from "./shell/tools";
import { Icon, Toolbar } from "./shell/Toolbar";
import { FxStepper } from "./shell/FxStepper";
import { nudgeShape } from "./modes/frames/model";
import { useSession } from "./store/useSession";
import { newSession, type ModeId, type Session } from "./store/session";
import { MODES } from "./modes";
import { ShowPanel } from "./shell/ShowPanel";
import { ErrorBoundary } from "./shell/ErrorBoundary";
import { playEverything } from "./media/play";
import { useLive, outputOf } from "./live/useLive";
import { Guides } from "./live/Guides";
import { OutputWrap } from "./live/OutputWrap";
import { ProjectorPanel } from "./live/ProjectorPanel";
import { useProjector } from "./live/projector";
import { isPhone } from "./media/webcam";
import { LivePanel } from "./live/LivePanel";
import { ExitPerform } from "./shell/ExitPerform";
import { whenFirstSaved } from "./offline/offline";
import { LoopContext, useLoops } from "./media/useLoops";

export const seed = (m: ModeId): Session => Object.assign(newSession(m), ...MODES.map((d) => d.seed?.() ?? {}));

const MODE_NOTE: Partial<Record<ModeId, string>> = { frames: "Fit pictures and video onto real shapes", railway: "Ghosts on the station platform", scene: "Build a 3D stage or room", ghost: "Set up a Pepper's ghost" };

export function App() {
  const [toastMsg, setToast] = useState<string | null>(null);
  const toast = useCallback((m: string) => { setToast(m); setTimeout(() => setToast((now) => (now === m ? null : now)), Math.max(3500, m.length * 60)); /* long messages stay up long enough to read */ }, []);
  const { session, update, play, replace, startBlank, undo, redo, canUndo, canRedo } = useSession(seed, toast);
  const [snap, setSnap] = useState<Snap>("hidden");
  const [tab, setTab] = useState<ModeId | "show" | "live">("frames");
  const [advanced, setAdvanced] = useState(() => localStorage.getItem("tf-advanced") === "1");
  const [focusRight, setFocusRight] = useState(false);
  const [tool, setTool] = useState<ToolId | null>(null);
  const [barHidden, setBarHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const vh = useViewportH();
  const perform = usePerform();
  const projecting = useProjector();
  const live = useLive(session, update, perform, { undo, redo, canUndo, canRedo, play });
  useLoops(session);
  useEffect(() => whenFirstSaved(() => toast("Saved on this device. It now opens with no internet.")), [toast]);

  useEffect(() => { if (session) setTab((t) => (t === "show" || t === "live" ? t : session.mode)); }, [session?.mode]);
  useEffect(() => { localStorage.setItem("tf-advanced", advanced ? "1" : "0"); }, [advanced]);
  useEffect(() => { window.addEventListener("pointerdown", playEverything); return () => window.removeEventListener("pointerdown", playEverything); }, []);

  // the measuring lines must never end up in a show
  useEffect(() => { if (perform.on && session && (session.frames.ruler || session.output?.guides)) update({ frames: { ...session.frames, ruler: undefined }, ...(session.output ? { output: { ...session.output, guides: false } } : {}) }); }, [perform.on]);

  const close = () => { setSnap("hidden"); if (session) setTab(session.mode); };
  const bar = session ? barFor(session) : "idle";
  // letting go of a shape closes its tools, and picking one closes the Add and Backdrop panels
  useEffect(() => { if (tool && snap !== "hidden" && !toolStillFits(tool, bar)) close(); }, [tool, bar, snap]);

  if (!session) return <div className="stage" />;
  const def = MODES.find((m) => m.id === session.mode)!;
  const open = (t: ToolId) => { setTool(t); setSnap(snap === "full" ? "full" : "peek"); setBarHidden(false); };
  const props = { session, update, live, advanced, perform: perform.on, toast, setFocusRight, setBusy, section: tool, sheetTop: snap === "peek" ? sheetTop(snap, vh) : undefined,
    openSheet: () => open(session.mode === "frames" ? "more" : "panel"), peekSheet: close, closeSheet: close };
  const panelDef = tab === "show" || tab === "live" ? null : MODES.find((m) => m.id === tab)!;

  const pickTab = (t: ModeId | "show" | "live") => {
    setTab(t);
    if (t === "show" || t === "live") return open("panel");
    if (t !== session.mode) update({ mode: t });
    setSnap("hidden");
  };
  const onBlank = async () => {
    const r = await startBlank();
    if (r === "failed") return toast("Couldn't save this show, so it's still open. The device may be out of storage.");
    setTab("frames"); setSnap("hidden"); setBarHidden(false);
    toast(r === "new" ? "Blank session ready. Your last show is in Shows." : "This session is already blank.");
  };
  const f = session.frames;
  const onItem = (i: BarItem) => {
    if (i === "undo") return undo();
    if (i === "redo") return redo();
    if (i === "perform") { close(); perform.enter(); playEverything(); return; }
    if (i === "cancel") return update({ frames: { ...f, shapeDraft: undefined, maskDraft: undefined } });
    if (i === "corner-done") return update({ frames: { ...f, selCorner: undefined } });
    if (tool === i && snap !== "hidden") return close();
    if (tab === "show" || tab === "live") setTab(session.mode);
    open(i as ToolId);
  };
  const onNudge = (dx: number, dy: number) => {
    const s = f.surfaces.find((x) => x.id === f.sel);
    if (s?.locked) return toast("This shape is locked. Unlock it in More, with Advanced on.");
    if (s) update({ frames: { ...f, surfaces: f.surfaces.map((x) => (x.id === s.id ? nudgeShape(x, f.selCorner, dx, dy) : x)) } });
  };
  const tabs: { id: ModeId | "show" | "live"; name: string; note: string }[] = [
    ...MODES.map((m) => ({ id: m.id, name: m.name, note: MODE_NOTE[m.id] ?? "" })),
    { id: "live", name: "Live", note: "Cues, timing and the phone remote" }, { id: "show", name: "Shows", note: "Save, open and start new shows" },
  ];
  const title = tool === "panel" ? tabs.find((t) => t.id === tab)?.name ?? def.name : tool ? LABEL[tool] : "Controls";

  return (
    <LoopContext value={{ session, update }}>
    <div className={perform.on ? "perform" : ""}>
      <OutputWrap o={outputOf(session)} active={perform.on} blackout={session.frames.blackout}>
        <ErrorBoundary resetKey={session.mode}><def.Stage {...props} /></ErrorBoundary>
        {perform.on && session.output?.guides && session.mode === "frames" && !session.frames.ruler && <Guides s={session} />}
      </OutputWrap>
      {perform.on && <ExitPerform awake={perform.awake} onExit={perform.exit} />}
      {perform.on && <div className="perform-hint">Double-tap, Esc or ✕ to exit</div>}
      {!perform.on && <>
        <div className={`topbar ${busy ? "busy" : ""}`}>
          <button className="mode-btn" aria-label={`${def.name}. Go to another part of the app`} aria-expanded={tool === "modes" && snap !== "hidden"} onClick={() => (tool === "modes" && snap !== "hidden" ? close() : open("modes"))}><Icon id="modes" />{def.name}</button>
          {!isPhone() && !barHidden && snap === "hidden" && bar !== "draw" && bar !== "pick" && <button className={`mode-btn to-right ${projecting ? "live-on" : ""}`} onClick={() => open("projector")}><Icon id="projector" />{projecting ? "Projector on" : "Projector"}</button>}
          {!barHidden && snap === "hidden" && bar !== "draw" && bar !== "pick" && <button className="mode-btn" onClick={() => setBarHidden(true)}>Hide tools</button>}
        </div>
        {bar === "shape" && !barHidden && snap === "hidden" && !f.selMask && !f.blackout && <FxStepper f={f} busy={busy} onChange={(frames) => update({ frames })} onOpen={() => onItem("media")} />}
        {barHidden && bar !== "draw" ? <Fab onClick={() => setBarHidden(false)} left={focusRight} />
          : <Toolbar bar={bar} tool={snap === "hidden" ? null : tool} busy={busy} empty={!f.surfaces.length} canUndo={canUndo} canRedo={canRedo} onItem={onItem} onNudge={onNudge} />}
      </>}
      <Sheet snap={snap} onSnap={(s) => (s === "hidden" ? close() : setSnap(s))} label={title} header={
        <div className="sheet-head">
          <h2>{title}</h2>
          {tool !== "modes" && <button className={`adv-btn ${advanced ? "on" : ""}`} role="switch" aria-checked={advanced} onPointerDown={(e) => e.stopPropagation()} onClick={() => setAdvanced(!advanced)}
            title="Show every setting">{advanced ? "Advanced ✓" : "Advanced"}</button>}
          <button className="icon-btn" aria-label="Close" onPointerDown={(e) => e.stopPropagation()} onClick={close}>✕</button>
        </div>
      }>
        {tool === "modes" && <div className="mode-list">
          <button className="new-blank" onClick={onBlank}><b>＋ New blank session</b><small>Saves this one first</small></button>
          {tabs.map((t) => <button key={t.id} className={t.id === session.mode ? "on" : ""} aria-current={t.id === session.mode ? "page" : undefined} onClick={() => pickTab(t.id)}><b>{t.name}</b><small>{t.note}</small></button>)}
        </div>}
        {tool === "projector" && <ProjectorPanel session={session} update={update} toast={toast} />}
        <div hidden={tool === "modes" || tool === "projector"}>
          {panelDef ? <panelDef.Panel {...props} /> : tab === "live" ? <LivePanel session={session} update={update} live={live} advanced={advanced} toast={toast} /> : <ShowPanel session={session} replace={replace} startBlank={onBlank} update={update} seed={seed} toast={toast} />}
        </div>
      </Sheet>
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </div>
    </LoopContext>
  );
}
