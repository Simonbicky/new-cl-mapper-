// Ways to play with what's on the wall. Everyone moves, sees and hears differently, so each way does the same job: it tells the wall
// where someone is, or how much. The same screen is used on the show device and on the controller.
import { useEffect, useRef, useState } from "react";
import { micLevel, micOn, startMic, stopMic } from "../modes/fx/audio";
import type { Sensory } from "../store/session";
import { Pic } from "../shell/Pic";
import { ROOMS } from "./sensory";
import { STILL, TouchPad, type Emit } from "./TouchPad";

/** Loudness to a swell: a quiet room is nothing, a comfortable hum is most of the way. */
export const humFrom = (level: number) => Math.min(1, Math.max(0, (level - 0.05) * 2.6));

function Hum({ emit, disabled }: { emit: Emit; disabled?: boolean }) {
  const [state, setState] = useState<"off" | "on" | "no">("off"), [v, setV] = useState(0), ours = useRef(false), say = useRef(emit); say.current = emit;
  const start = async () => { const was = micOn(); if (await startMic()) { ours.current = !was; setState("on"); } else setState("no"); };
  useEffect(() => { if (state !== "on") return; const t = setInterval(() => { if (!micOn()) return setState("off"); const n = humFrom(micLevel()); setV((o) => o + (n - o) * 0.25); say.current({ type: "hum", v: n }); }, 70); return () => { clearInterval(t); say.current({ type: "hum", v: 0 }); if (ours.current) stopMic(); ours.current = false; }; }, [state]);
  if (state !== "on") return <div className="play-box"><button className="big-go" disabled={disabled} onClick={start}><i><Pic id="mic" size={26} /></i>Start listening</button><p className="note">{state === "no" ? "The mic was blocked. Allow it for this site in your browser's settings, then try again." : "Hum, sing or talk and the picture swells. Only how loud it is gets used. Nothing is recorded."}</p></div>;
  return <div className="play-box"><div className="swell" aria-hidden><i style={{ transform: `scale(${0.3 + 0.7 * v})`, opacity: 0.35 + 0.65 * v }} /></div><div className="btns"><button className="btn" onClick={() => setState("off")}>Stop listening</button></div></div>;
}

function OneButton({ emit, disabled, breath, keys }: { emit: Emit; disabled?: boolean; breath: boolean; keys?: boolean }) {
  const [on, setOn] = useState(false), say = useRef(emit); say.current = emit;
  const tell = (v: boolean) => say.current({ type: "touch", id: "button", x: 0.5, y: 0.5, on: v });
  useEffect(() => { if (!on) return; tell(true); const t = setInterval(() => tell(true), STILL); return () => { clearInterval(t); tell(false); }; }, [on]);
  useEffect(() => { if (!keys || disabled) return; const key = (e: KeyboardEvent) => e.key === " " || e.key === "Enter", d = (e: KeyboardEvent) => { if (key(e) && !(e.target as HTMLElement).closest?.("button:not(.one), input")) { e.preventDefault(); setOn(true); } }, u = (e: KeyboardEvent) => { if (key(e)) setOn(false); }, off = () => setOn(false); window.addEventListener("keydown", d); window.addEventListener("keyup", u); window.addEventListener("blur", off); return () => { window.removeEventListener("keydown", d); window.removeEventListener("keyup", u); window.removeEventListener("blur", off); }; }, [keys, disabled]);
  return <div className="play-box"><button className={`one ${on ? "on" : ""}`} disabled={disabled} aria-pressed={on} onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* let go already */ } setOn(true); }} onPointerUp={() => setOn(false)} onPointerCancel={() => setOn(false)} onLostPointerCapture={() => setOn(false)} onContextMenu={(e) => e.preventDefault()}
    onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); e.stopPropagation(); setOn(true); } }} onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") { e.stopPropagation(); setOn(false); } }} onBlur={() => setOn(false)}>{breath ? (on ? "Breathe in" : "Breathe out") : on ? "Glowing" : "Hold"}</button>
    <p className="note">{breath ? "Hold while you breathe in and let go as you breathe out. The circle follows you." : "Hold it and the picture wakes up. An adapted switch or the Space key works too."}</p></div>;
}

const WAYS = [["touch", "touch", "Touch"], ["hum", "mic", "Hum"], ["button", "button", "One button"]] as const;
export function Play({ s, emit, disabled, keys, onQuiet }: { s: Sensory; emit: Emit; disabled?: boolean; /** Space and Enter press the one button. */ keys?: boolean; onQuiet?: () => void }) {
  const [way, setWay] = useState<"touch" | "hum" | "button">("touch"), [big, setBig] = useState(false);
  return <div className={`play ${big ? "big" : ""}`}>
    <div className="ways" role="group" aria-label="Ways to play">{WAYS.map(([id, icon, label]) => <button key={id} className={id === way ? "on" : ""} aria-pressed={id === way} onClick={() => setWay(id)}><i><Pic id={icon} size={24} /></i>{label}</button>)}</div>
    {way === "touch" ? <TouchPad emit={emit} disabled={disabled} hint={ROOMS.find((r) => r.id === s.room)?.hint ?? "Touch here"} /> : way === "hum" ? <Hum emit={emit} disabled={disabled} /> : <OneButton emit={emit} disabled={disabled} breath={s.room === "breath"} keys={keys} />}
    <div className="play-foot">{big && onQuiet && <button className="quiet-btn" disabled={disabled} onClick={onQuiet}>All quiet</button>}<button className="btn" onClick={() => setBig(!big)}>{big ? "Smaller" : "⤢ Fill the screen"}</button></div>
  </div>;
}
