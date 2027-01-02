// The controller to hand to the person using the space: one thing to play with, pictures with words, a few sliders, and All quiet always in reach.
import { useRef, useState } from "react";
import type { Sensory } from "../store/session";
import { Comfort } from "./Comfort";
import { Play } from "./Play";
import { RoomGrid } from "./RoomGrid";
import { offered } from "./sensory";
import type { Emit } from "./TouchPad";
import type { RemoteCmd } from "./remote";

const ME = Math.random().toString(36).slice(2, 7); // two controllers can play together
export function SensoryRemote({ s, ok, lost, send, onLeave, onRetry }: { s: Sensory; ok: boolean; lost: boolean; send: (c: RemoteCmd) => void; onLeave: () => void; onRetry: () => void }) {
  const [mine, setMine] = useState<Partial<Sensory>>({}), clear = useRef(0), hold = useRef(0), queued = useRef(0), next = useRef<Partial<Sensory>>({});
  const slide = (p: Partial<Sensory>) => { // the slider follows the finger at once, and the wall about 15 times a second
    setMine((m) => ({ ...m, ...p })); next.current = { ...next.current, ...p }; clearTimeout(clear.current); clear.current = window.setTimeout(() => setMine({}), 1200);
    if (!queued.current) queued.current = window.setTimeout(() => { queued.current = 0; send({ cmd: "comfort", p: next.current }); next.current = {}; }, 65);
  };
  const emit: Emit = (m) => send(m.type === "hum" ? { cmd: "hum", v: m.v } : { cmd: "touch", x: m.x, y: m.y, on: m.on, id: `${ME}-${m.id}` });
  const press = () => { hold.current = window.setTimeout(onLeave, 1500); }, lift = () => clearTimeout(hold.current);
  const now = { ...s, ...mine };
  return (
    <div className="sensory-remote">
      {!ok && <p className="status">{lost ? <>Connection lost. <button className="btn" onClick={onRetry}>Try again</button></> : "Connecting…"}</p>}
      {s.quiet ? <p className="quiet-note">All quiet.<small>Pick a picture when you're ready.</small></p>
        : <Play s={now} emit={emit} disabled={!ok} keys onQuiet={() => send({ cmd: "quiet", on: true })} />}
      <RoomGrid rooms={offered(s)} s={s} disabled={!ok} onPick={(id) => send({ cmd: "room", id })} />
      <Comfort disabled={!ok} s={now} onChange={slide} />
      <button className="leave" onPointerDown={press} onPointerUp={lift} onPointerLeave={lift} onPointerCancel={lift} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => e.key === "Enter" && onLeave()}>Hold for the full remote</button>
      <div className="quiet-bar"><button className={`quiet-btn ${s.quiet ? "on" : ""}`} aria-pressed={!!s.quiet} disabled={!ok} onClick={() => send({ cmd: "quiet", on: !s.quiet })}>{s.quiet ? "Bring it back" : "All quiet"}</button></div>
    </div>
  );
}
