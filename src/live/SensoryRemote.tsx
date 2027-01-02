// The controller to hand to the person using the space: pictures with words, one touch pad, three sliders, and All quiet. No menus to get lost in.
import { useRef, useState } from "react";
import type { Sensory } from "../store/session";
import { Comfort } from "./Comfort";
import { TouchPad } from "./TouchPad";
import { offered } from "./sensory";
import type { RemoteCmd } from "./remote";

export function SensoryRemote({ s, ok, lost, send, onLeave, onRetry }: { s: Sensory; ok: boolean; lost: boolean; send: (c: RemoteCmd) => void; onLeave: () => void; onRetry: () => void }) {
  const [mine, setMine] = useState<Partial<Sensory>>({}), clear = useRef(0), hold = useRef(0), queued = useRef(0), next = useRef<Partial<Sensory>>({});
  const slide = (p: Partial<Sensory>) => { // the slider follows the finger at once, and the wall about 15 times a second
    setMine((m) => ({ ...m, ...p })); next.current = { ...next.current, ...p }; clearTimeout(clear.current); clear.current = window.setTimeout(() => setMine({}), 1200);
    if (!queued.current) queued.current = window.setTimeout(() => { queued.current = 0; send({ cmd: "comfort", p: next.current }); next.current = {}; }, 65);
  };
  const press = () => { hold.current = window.setTimeout(onLeave, 1500); }, lift = () => clearTimeout(hold.current);
  return (
    <div className="sensory-remote">
      {!ok && <p className="status">{lost ? <>Connection lost. <button className="btn" onClick={onRetry}>Try again</button></> : "Connecting…"}</p>}
      {s.room === "touch" && !s.quiet && <TouchPad disabled={!ok} onTouch={(x, y) => send({ cmd: "touch", x, y })} />}
      <div className="room-grid">{offered(s).map((r) => <button key={r.id} className={`room ${s.room === r.id && !s.quiet ? "on" : ""}`} aria-pressed={s.room === r.id && !s.quiet} disabled={!ok} onClick={() => send({ cmd: "room", id: r.id })}><i aria-hidden>{r.icon}</i>{r.label}</button>)}</div>
      <Comfort disabled={!ok} s={{ ...s, ...mine }} onChange={slide} onQuiet={(on) => send({ cmd: "quiet", on })} />
      <button className="leave" onPointerDown={press} onPointerUp={lift} onPointerLeave={lift} onPointerCancel={lift} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => e.key === "Enter" && onLeave()}>Hold for the full remote</button>
    </div>
  );
}
