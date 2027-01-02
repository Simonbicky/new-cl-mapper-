// The screen on the remote phone: big Go and Back, the cue list, blackout and brightness.
import { useEffect, useRef, useState } from "react";
import { BandRemote } from "./BandRemote";
import { SensoryRemote } from "./SensoryRemote";
import { RemoteEditor } from "./RemoteEditor";
import { connectRemote, type HostMsg, type RemoteCmd, type RemoteState } from "./remote";
import { useCallback } from "react";

export function RemoteApp({ code }: { code: string }) {
  const [st, setSt] = useState<RemoteState | null>(null);
  const [status, setStatus] = useState<{ s: string; msg?: string }>({ s: "connecting" });
  const link = useRef<ReturnType<typeof connectRemote> | null>(null);
  const [n, retry] = useState(0);
  const [editing, setEditing] = useState(false), [simple, setSimple] = useState(true);
  const ears = useRef(new Set<(m: HostMsg) => void>());
  const subscribe = useCallback((f: (m: HostMsg) => void) => { ears.current.add(f); return () => { ears.current.delete(f); }; }, []);
  const sendEdit = useCallback((c: RemoteCmd) => link.current?.send(c), []);
  useEffect(() => {
    link.current = connectRemote(code, setSt, (s, msg) => setStatus({ s, msg }), (m) => ears.current.forEach((f) => f(m)));
    return () => link.current?.stop();
  }, [code, n]);
  const send = (c: RemoteCmd) => { navigator.vibrate?.(15); link.current?.send(c); };
  const ok = status.s === "connected";
  if (editing) return <RemoteEditor key={`${n}${ok}`} send={sendEdit} subscribe={subscribe} ok={ok} performing={!!st?.performing} onBack={() => setEditing(false)} />;
  if (st?.sensory?.on && simple) return <SensoryRemote s={st.sensory} ok={ok} send={sendEdit} onLeave={() => setSimple(false)} onRetry={() => retry(n + 1)} lost={status.s !== "connected" && status.s !== "connecting"} />;
  return (
    <div className="remote-app">
      <h1>{st?.name ?? "Tree Frames remote"}</h1>
      <div className="status">
        {status.s === "connecting" ? `Connecting to ${code}…` : ok ? `✓ Connected to ${code}` : status.s === "lost" ? "Connection lost." : status.msg ?? "Couldn't connect."}
        {!ok && status.s !== "connecting" && <> <button className="btn" onClick={() => retry(n + 1)}>Try again</button></>}
      </div>
      <button className="btn edit-wall" disabled={!ok} onClick={() => setEditing(true)}>✥ Edit the projection<small>Move, resize, warp and change what each shape shows</small></button>
      {st?.sensory?.on && <button className="btn edit-wall" onClick={() => setSimple(true)}>🫧 Sensory controller<small>The simple screen to hand to someone</small></button>}
      <div className="go-row">
        <button className="back-btn" disabled={!ok || !st?.cues.length} onClick={() => send({ cmd: "back" })}>◀ Back</button>
        <button className="stop-btn" disabled={!ok || !st || (st.blackout && st.idx < 0)} onClick={() => send({ cmd: "stop" })}>■ Stop</button>
        <button className="go-btn" disabled={!ok || !st?.cues.length} onClick={() => send({ cmd: "go" })}>GO ▶</button>
      </div>
      {st && !st.sensory?.on && <BandRemote subscribe={subscribe} st={st} ok={ok} send={send} quiet={(c) => link.current?.send(c)} />}
      {st?.timed && <div className="btns"><button className="btn" disabled={!ok} onClick={() => send({ cmd: "hold" })}>{st.timed === "held" ? "▶ Carry on" : "❚❚ Hold this look"}</button></div>}
      {st && st.blackout && st.idx < 0 && <p className="cue-next">Stopped. GO starts from the top.</p>}
      {st && st.cues.length > 0 && <p className="cue-next">Next: {((st.idx + 1) % st.cues.length) + 1}. {st.cues[(st.idx + 1) % st.cues.length]}</p>}
      {st && !st.cues.length && <p className="note">No cues yet. Save some on the show phone (Cues).</p>}
      {!!st?.scenes?.length && <><div className="grid-label">Scenes</div><div className="chip-grid tiny">
        {st.scenes.map((x) => <button key={x.id} className={`chip ${x.id === st.playing ? "on" : ""}`} disabled={!ok} onClick={() => send({ cmd: "scene", id: x.id })}>▶ {x.name}</button>)}
        {st.playing && <button className="chip" disabled={!ok} onClick={() => send({ cmd: "scene", id: null })}>Back to the cue list</button>}
      </div><div className="grid-label">{st.playing ? "Cues in this scene" : "Cues"}</div></>}
      <div className="cue-list">
        {st?.cues.map((c, i) => (
          <button key={i} className={`cue-row ${i === st.idx ? "on" : ""}`} onClick={() => send({ cmd: "cue", idx: i })}>
            <span className="cue-num">{i + 1}</span><span className="cue-name">{c}</span>
          </button>
        ))}
      </div>
      {st && <>
        <div className="btns">
          <button className={`btn ${st.blackout ? "primary" : ""}`} onClick={() => send({ cmd: "blackout", on: !st.blackout })}>{st.blackout ? "Blackout ON" : "Blackout"}</button>
          <button className="btn" onClick={() => send({ cmd: "perform", on: !st.performing })}>{st.performing ? "Stop performing" : "Start performing"}</button>
        </div>
        <div className="row"><span className="row-label">Brightness</span><span className="row-ctl">
          <input type="range" min={0} max={1.5} step={0.05} value={st.brightness} onChange={(e) => send({ cmd: "bright", v: +e.target.value })} />
          <output>{Math.round(st.brightness * 100)}%</output></span></div>
      </>}
      <p className="note">Keep this screen open. Leave the remote with <a href={location.pathname} onClick={() => { location.hash = ""; }}>Open the full app</a>.</p>
    </div>
  );
}
