import { useCallback, useEffect, useState } from "react";
import { Fab } from "./shell/Fab";
import { Sheet } from "./shell/Sheet";
import { usePerform } from "./shell/perform";
import type { Snap } from "./shell/snap";
import { Seg } from "./shell/ui";
import { useSession } from "./store/useSession";
import { newSession, type ModeId, type Session } from "./store/session";
import { mode as frames } from "./modes/frames";
import { mode as ghost } from "./modes/ghost";
import { mode as scene } from "./modes/scene";
import { mode as fx } from "./modes/fx";
import { ShowPanel } from "./shell/ShowPanel";
import type { ModeDef } from "./modes/types";

const MODES: ModeDef[] = [frames, ghost, scene, fx];
export const seed = (m: ModeId): Session => Object.assign(newSession(m), ...MODES.map((d) => d.seed?.() ?? {}));

export function App() {
  const { session, update, replace } = useSession(seed);
  const [snap, setSnap] = useState<Snap>("hidden");
  const [tab, setTab] = useState<ModeId | "show">("frames");
  const [advanced, setAdvanced] = useState(() => localStorage.getItem("tf-advanced") === "1");
  const [toastMsg, setToast] = useState<string | null>(null);
  const [focusRight, setFocusRight] = useState(false);
  const perform = usePerform();

  useEffect(() => { if (session) setTab((t) => (t === "show" ? t : session.mode)); }, [session?.mode]);
  useEffect(() => { localStorage.setItem("tf-advanced", advanced ? "1" : "0"); }, [advanced]);
  const toast = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(null), 3500); }, []);

  if (!session) return <div className="stage" />;
  const def = MODES.find((m) => m.id === session.mode)!;
  const props = { session, update, advanced, perform: perform.on, toast, setFocusRight, openSheet: () => setSnap("full") };
  const panelDef = tab === "show" ? null : MODES.find((m) => m.id === tab)!;

  const pickTab = (t: ModeId | "show") => {
    setTab(t);
    if (t !== "show" && t !== session.mode) update({ mode: t });
  };

  return (
    <div className={perform.on ? "perform" : ""}>
      <def.Stage {...props} />
      {perform.on && <div className="perform-hint">Triple-tap to exit</div>}
      {snap === "hidden" && <Fab onClick={() => setSnap("peek")} left={focusRight} />}
      <Sheet snap={snap} onSnap={setSnap} header={
        <>
          <div className="sheet-head">
            <nav className="tabs">
              {MODES.map((m) => (
                <button key={m.id} className={`tab ${tab === m.id ? "on" : ""}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => pickTab(m.id)}>{m.name}</button>
              ))}
              <button className={`tab ${tab === "show" ? "on" : ""}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => pickTab("show")}>Shows</button>
            </nav>
            <button className="icon-btn" aria-label="Close controls" onPointerDown={(e) => e.stopPropagation()} onClick={() => setSnap("hidden")}>✕</button>
          </div>
          <div className="quick" onPointerDown={(e) => e.stopPropagation()}>
            <button className="perform-btn" onClick={() => { setSnap("hidden"); perform.enter(); }}>▶ Perform</button>
            <Seg value={advanced ? "adv" : "simple"} onChange={(v) => setAdvanced(v === "adv")}
              options={[{ id: "simple", label: "Simple" }, { id: "adv", label: "Advanced" }]} />
            {panelDef?.Quick && <panelDef.Quick {...props} />}
          </div>
        </>
      }>
        {panelDef ? <panelDef.Panel {...props} /> : <ShowPanel session={session} replace={replace} update={update} seed={seed} toast={toast} />}
      </Sheet>
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </div>
  );
}
