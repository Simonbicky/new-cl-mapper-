// Editing the projection from a phone remote. The same stage and panels as the app, working on the show device's shapes.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LoopContext } from "../media/useLoops";
import { FramesPanel } from "../modes/frames/Panel";
import { FramesStage } from "../modes/frames/Stage";
import { keepBox, nudgeShape } from "../modes/frames/model";
import { ErrorBoundary } from "../shell/ErrorBoundary";
import { FxStepper } from "../shell/FxStepper";
import { Sheet, useViewportH } from "../shell/Sheet";
import { sheetTop, type Snap } from "../shell/snap";
import { hasAdvanced, barFor, LABEL, toolStillFits, type BarItem, type ToolId } from "../shell/tools";
import { Toolbar } from "../shell/Toolbar";
import { setAway, type AwayItem } from "../store/db";
import { newSession, uid, type Session } from "../store/session";
import type { EditState, Edits, HostMsg, RemoteCmd } from "./remote";
import { outputOf } from "./useLive";

const MAX_SEND = 40 * 1024 * 1024; // it goes phone to laptop, so keep it to what arrives in reasonable time

/** The show's shapes as this phone has them: its own changes show at once, everything else follows the show device. */
export function useEdits(send: (c: RemoteCmd) => void, subscribe: (f: (m: HostMsg) => void) => () => void) {
  const [st, setSt] = useState<EditState | null>(null);
  const me = useRef(uid()), n = useRef(0), waiting = useRef<Edits>({}), timer = useRef(0), adds = useRef(new Map<string, { ok: (i: AwayItem) => void; bad: (e: Error) => void }>());
  const flush = useCallback(() => {
    clearTimeout(timer.current); timer.current = 0;
    if (!Object.keys(waiting.current).length) return;
    send({ cmd: "edit", from: me.current, n: n.current, edits: waiting.current }); waiting.current = {};
  }, [send]);
  const edit = useCallback((p: Edits) => {
    n.current++; waiting.current = { ...waiting.current, ...p };
    setSt((s) => s && { ...s, edits: { ...s.edits, ...p } });
    if (!timer.current) timer.current = window.setTimeout(flush, 35);
  }, [flush]);
  useEffect(() => {
    const add = async (f: File, ghost: boolean) => {
      if (f.size > MAX_SEND) throw new Error(`${f.name} is too big to send from the remote (40 MB at most). Add it on the show device.`);
      const data = await f.arrayBuffer(), req = uid();
      return new Promise<AwayItem>((ok, bad) => { adds.current.set(req, { ok, bad }); send({ cmd: "add", req, name: f.name, type: f.type, ghost, data }); });
    };
    setAway([], add);
    const off = subscribe((m) => {
      if (m.kind === "library") setAway(m.items, add);
      else if (m.kind === "added") { const a = adds.current.get(m.req); adds.current.delete(m.req); if (m.item) a?.ok(m.item); else a?.bad(new Error(m.error)); }
      // an answer from before this phone's latest change would pull a shape back under the finger
      else setSt((s) => (s && (m.seen[me.current] ?? 0) < n.current ? { ...m, edits: s.edits } : m));
    });
    send({ cmd: "hello-edit" }); send({ cmd: "library" });
    return () => { off(); flush(); adds.current.forEach((a) => a.bad(new Error("The connection was lost before that arrived."))); adds.current.clear(); };
  }, [send, subscribe, flush]);
  return { st, edit, flush };
}

/** The picture's place on the phone: its true shape, as big as fits above whatever is open. */
export function fitStage(aspect: number, vw: number, vh: number, bottom: number) {
  const wide = vw > vh, top = wide ? 8 : 64, room = Math.max(80, bottom - top - 8), maxW = vw - (wide ? 0 : 12);
  const h = Math.min(room, maxW / aspect), w = h * aspect;
  return { left: (vw - w) / 2, top: top + (wide ? 0 : Math.max(0, (room - h) / 2) * 0.6), width: w, height: h };
}

export function RemoteEditor({ send, subscribe, ok, performing, onBack }: { send: (c: RemoteCmd) => void; subscribe: (f: (m: HostMsg) => void) => () => void; ok: boolean; performing: boolean; onBack: () => void }) {
  const { st, edit, flush } = useEdits(send, subscribe);
  const base = useMemo(() => newSession(), []);
  const [tool, setTool] = useState<ToolId | null>(null), [snap, setSnap] = useState<Snap>("hidden"), [busy, setBusy] = useState(false), [advanced, setAdvanced] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const toast = useCallback((m: string) => { setMsg(m); setTimeout(() => setMsg((x) => (x === m ? null : x)), Math.max(3500, m.length * 60)); }, []);
  const vh = useViewportH(), vw = window.innerWidth;
  const session: Session | null = st && { ...base, ...st.edits } as Session;
  const bar = session ? barFor(session) : "idle";
  const close = () => setSnap("hidden");
  useEffect(() => { if (tool && snap !== "hidden" && !toolStillFits(tool, bar)) close(); }, [tool, bar, snap]);

  const top = <div className="topbar"><button className="mode-btn" onClick={onBack}>‹ Control</button>
    {session?.mode === "frames" && <button className={`mode-btn to-right ${outputOf(session).guides ? "live-on" : ""}`} aria-pressed={!!outputOf(session).guides} aria-label="Outlines on the wall" onClick={() => edit({ output: { ...outputOf(session), guides: !outputOf(session).guides } })}>Outlines</button>}
    <button className={`mode-btn go-perform ${performing ? "live-on" : ""}`} aria-pressed={performing} disabled={!ok} onClick={() => send({ cmd: "perform", on: !performing })}>{performing ? "Performing" : "Perform"}</button></div>;
  if (!session || !ok) return <div className="remote-edit">{top}<div className="empty-hint">{ok ? "Getting the shapes…" : "Not connected"}<small>{ok ? "If this stays, refresh the app on the show device" : "Go back to Control to reconnect"}</small></div></div>;
  if (session.mode !== "frames") return <div className="remote-edit">{top}<div className="empty-hint">The show is on another part of the app<small>Shapes can be edited in Map</small><button className="btn primary" style={{ pointerEvents: "auto", marginTop: 10 }} onClick={() => edit({ mode: "frames" })}>Switch the show to Map</button></div></div>;

  const f = session.frames;
  // a live camera or 3D scene backdrop stays on the show device; here it would start this phone's own
  const bgHere = f.bg?.kind === "photo" ? f.bg : undefined;
  const view: Session = { ...session, frames: { ...f, bg: bgHere, blackout: false } };
  const update = (p: Partial<Session>) => edit(p.frames ? { ...p, frames: { ...p.frames, bg: f.bg, blackout: p.frames.blackout !== view.frames.blackout ? p.frames.blackout : f.blackout } } : p);
  const open = (t: ToolId) => { setTool(t); setSnap(snap === "full" ? "full" : "peek"); };
  const props = { session: view, update, advanced, perform: false, toast, setFocusRight: () => {}, setBusy, section: tool, openSheet: () => open("more"), peekSheet: close, closeSheet: close };
  const onItem = (i: BarItem) => {
    if (i === "undo" || i === "redo") { flush(); return send({ cmd: i }); }
    if (i === "perform") return send({ cmd: "perform", on: !performing });
    if (i === "cancel") return edit({ frames: { ...f, shapeDraft: undefined, maskDraft: undefined } });
    if (i === "corner-done") return edit({ frames: { ...f, selCorner: undefined } });
    if (tool === i && snap !== "hidden") return close();
    open(i as ToolId);
  };
  const onNudge = (dx: number, dy: number) => {
    const s = f.surfaces.find((x) => x.id === f.sel);
    if (s?.locked) return toast("This shape is locked. Unlock it in More, with Advanced on.");
    if (s) edit({ frames: { ...f, surfaces: keepBox(f.surfaces, f.surfaces.map((x) => (x.id === s.id ? nudgeShape(x, f.selCorner, dx, dy) : x))) } });
  };
  const fx = bar === "shape" && snap === "hidden" && !f.selMask;
  return (
    <LoopContext value={{ session: view, update }}>
      <div className="remote-edit">
        <div className="remote-stage" style={fitStage(st!.aspect || 16 / 9, vw, vh, snap === "hidden" ? vh - (vw > vh ? 82 : 150) : Math.max(sheetTop(snap, vh), 200))}>
          <ErrorBoundary resetKey={f.sel ?? ""}><FramesStage {...props} /></ErrorBoundary>
        </div>
        {!busy && top}
        {f.blackout && <p className="remote-dark">Blackout is on, so the wall is dark</p>}
        {fx && <FxStepper f={f} busy={busy} onChange={(frames) => edit({ frames })} onOpen={() => open("media")} />}
        <Toolbar hide={["backdrop"]} bar={bar} tool={snap === "hidden" ? null : tool} busy={busy} empty={!f.surfaces.length} canUndo={st!.canUndo} canRedo={st!.canRedo} onItem={onItem} onNudge={onNudge} />
        <Sheet snap={snap} onSnap={setSnap} label={tool ? LABEL[tool] : "Controls"} header={
          <div className="sheet-head">
            <h2>{tool ? LABEL[tool] : ""}</h2>
            {hasAdvanced(tool, "frames", view) && <button className={`adv-btn ${advanced ? "on" : ""}`} role="switch" aria-checked={advanced} onPointerDown={(e) => e.stopPropagation()} onClick={() => setAdvanced(!advanced)}>{advanced ? "Advanced ✓" : "Advanced"}</button>}
            <button className="icon-btn" aria-label="Close" onPointerDown={(e) => e.stopPropagation()} onClick={close}>✕</button>
          </div>}>
          <FramesPanel {...props} />
        </Sheet>
        {msg && <div className="toast" role="status">{msg}</div>}
      </div>
    </LoopContext>
  );
}
