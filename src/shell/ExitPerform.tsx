import { useEffect, useRef, useState } from "react";
import { exitFades, setExitFades } from "./perform";
import { Toggle } from "./ui";

const HOLD = 800;
/** After a hold, the finger is still down where the Perform button now is. Lifting it must not press that and start the show again. */
function eatNextClick() {
  const eat = (e: Event) => { e.stopPropagation(); e.preventDefault(); }, done = () => window.setTimeout(() => window.removeEventListener("click", eat, true), 350);
  window.addEventListener("click", eat, true);
  for (const up of ["pointerup", "pointercancel"]) window.addEventListener(up, done, { capture: true, once: true });
}
/** The visible way out of Perform. Bright after any touch or mouse move, then faint (or gone, if set to). A finger has to hold it, so a stray tap can't end the show. */
export function ExitPerform({ awake, touch, onExit }: { awake: boolean; touch: boolean; onExit: () => void }) {
  const [held, setHeld] = useState(false), timer = useRef(0), finger = useRef(false), out = useRef(onExit); out.current = onExit;
  const stop = () => { clearTimeout(timer.current); setHeld(false); };
  useEffect(() => stop, []);
  return <button className={`exit-perform ${awake || held ? "awake" : exitFades() ? "gone" : ""} ${held ? "held" : ""}`} style={{ "--hold": `${HOLD}ms` } as React.CSSProperties}
    onPointerDown={(e) => { finger.current = e.pointerType !== "mouse"; if (!finger.current) return; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* lifted already */ } setHeld(true); timer.current = window.setTimeout(() => { eatNextClick(); out.current(); }, HOLD); }}
    onPointerUp={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
    onClick={(e) => { if (!finger.current || e.detail === 0) onExit(); }}><span>{touch ? "Hold to exit" : "✕ Exit"}</span></button>;
}

export function ExitFadeToggle() {
  const [on, setOn] = useState(exitFades());
  return <Toggle label="Hide Exit button when idle" tip="In Perform, a faint Exit button stays in the corner. Turn this on if this screen is mirrored to the projector and the button shows on the wall. Touch the screen or move the mouse and it comes back." value={on} onChange={(v) => { setExitFades(v); setOn(v); }} />;
}
