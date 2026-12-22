import { useCallback, useEffect, useState } from "react";
import { Fab } from "./shell/Fab";
import { Sheet } from "./shell/Sheet";
import { usePerform } from "./shell/perform";
import type { Snap } from "./shell/snap";
import { useSession } from "./store/useSession";
import { newSession, type ModeId, type Session } from "./store/session";
import { MAIN_TABS, MODES } from "./modes";
import { ShowPanel } from "./shell/ShowPanel";
import { ErrorBoundary } from "./shell/ErrorBoundary";
import { playEverything } from "./media/play";
import { useLive, outputOf } from "./live/useLive";
import { OutputWrap } from "./live/OutputWrap";
import { LivePanel } from "./live/LivePanel";
import { ExitPerform } from "./shell/ExitPerform";
import { LoopContext, useLoops } from "./media/useLoops";

export const seed = (m: ModeId): Session => Object.assign(newSession(m), ...MODES.map((d) => d.seed?.() ?? {}));

export function App() {
  const [toastMsg, setToast] = useState<string | null>(null);
  const toast = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(null), 3500); }, []);
  const { session, update, replace, undo, redo, canUndo, canRedo } = useSession(seed, toast);
  const [snap, setSnap] = useState<Snap>("hidden");
  const [tab, setTab] = useState<ModeId | "show" | "live">("frames");
  const [advanced, setAdvanced] = useState(() => localStorage.getItem("tf-advanced") === "1");
  const [focusRight, setFocusRight] = useState(false);
  const [more, setMore] = useState(false);
  const perform = usePerform();
  const live = useLive(session, update, perform);
  useLoops(session);

  useEffect(() => { if (session) setTab((t) => (t === "show" || t === "live" ? t : session.mode)); }, [session?.mode]);
  useEffect(() => { localStorage.setItem("tf-advanced", advanced ? "1" : "0"); }, [advanced]);
  useEffect(() => { window.addEventListener("pointerdown", playEverything); return () => window.removeEventListener("pointerdown", playEverything); }, []);

  if (!session) return <div className="stage" />;
  const def = MODES.find((m) => m.id === session.mode)!;
  const props = { session, update, live, advanced, perform: perform.on, toast, setFocusRight, openSheet: () => setSnap("full"), peekSheet: () => setSnap("peek"), closeSheet: () => setSnap("hidden") };
  const panelDef = tab === "show" || tab === "live" ? null : MODES.find((m) => m.id === tab)!;

  const pickTab = (t: ModeId | "show" | "live") => {
    setTab(t);
    if (t !== "show" && t !== "live" && t !== session.mode) update({ mode: t });
  };

  return (
    <LoopContext value={{ session, update }}>
    <div className={perform.on ? "perform" : ""}>
      <OutputWrap o={outputOf(session)} active={perform.on} blackout={session.frames.blackout}>
        <ErrorBoundary resetKey={session.mode}><def.Stage {...props} /></ErrorBoundary>
      </OutputWrap>
      {perform.on && <ExitPerform awake={perform.awake} onExit={perform.exit} />}
      {perform.on && <div className="perform-hint">Double-tap, Esc or ✕ to exit</div>}
      {snap === "hidden" && <Fab onClick={() => setSnap("peek")} left={focusRight} />}
      <Sheet snap={snap} onSnap={setSnap} header={
        <>
          <div className="sheet-head">
            <nav className={`tabs ${more ? "wrap" : ""}`}>
              {MODES.filter((m) => MAIN_TABS.includes(m.id)).map((m) => (
                <button key={m.id} ref={(el) => { if (el && tab === m.id) el.scrollIntoView({ inline: "nearest", block: "nearest" }); }} className={`tab ${tab === m.id ? "on" : ""} ${m.id === "railway" ? "feature" : ""}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => pickTab(m.id)}>{m.name}</button>
              ))}
              <button ref={(el) => { if (el && tab === "live") el.scrollIntoView({ inline: "nearest", block: "nearest" }); }} className={`tab ${tab === "live" ? "on" : ""}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => pickTab("live")}>Live</button>
              <button className={`tab ${tab === "show" ? "on" : ""}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => pickTab("show")}>Shows</button>
              {(more || tab !== "live" && tab !== "show" && !MAIN_TABS.includes(tab)) && MODES.filter((m) => !MAIN_TABS.includes(m.id)).map((m) => (
                <button key={m.id} ref={(el) => { if (el && tab === m.id) el.scrollIntoView({ inline: "nearest", block: "nearest" }); }} className={`tab ${tab === m.id ? "on" : ""}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => pickTab(m.id)}>{m.name}</button>
              ))}
              <button className="tab more" aria-expanded={more} onPointerDown={(e) => e.stopPropagation()} onClick={() => setMore(!more)}>{more ? "Less" : "More…"}</button>
            </nav>
            <button className="icon-btn undo" aria-label="Undo" disabled={!canUndo} onPointerDown={(e) => e.stopPropagation()} onClick={undo}>↶</button>
            <button className="icon-btn undo" aria-label="Redo" disabled={!canRedo} onPointerDown={(e) => e.stopPropagation()} onClick={redo}>↷</button>
            <button className="icon-btn" aria-label="Close controls" onPointerDown={(e) => e.stopPropagation()} onClick={() => setSnap("hidden")}>✕</button>
          </div>
          <div className="quick" onPointerDown={(e) => e.stopPropagation()}>
            <button className="perform-btn" onClick={() => { setSnap("hidden"); perform.enter(); playEverything(); }}>▶ Perform</button>
            <button className={`adv-btn ${advanced ? "on" : ""}`} role="switch" aria-checked={advanced} onClick={() => setAdvanced(!advanced)}
              title="Show every setting">{advanced ? "Advanced ✓" : "Advanced"}</button>
            {panelDef?.Quick && <panelDef.Quick {...props} />}
          </div>
        </>
      }>
        {panelDef ? <panelDef.Panel {...props} /> : tab === "live" ? <LivePanel session={session} update={update} live={live} advanced={advanced} toast={toast} /> : <ShowPanel session={session} replace={replace} update={update} seed={seed} toast={toast} />}
      </Sheet>
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </div>
    </LoopContext>
  );
}
