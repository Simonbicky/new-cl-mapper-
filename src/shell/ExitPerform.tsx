import { useState } from "react";
import { exitFades, setExitFades } from "./perform";
import { Toggle } from "./ui";

/** The visible way out of Perform. Bright after any touch or mouse move, then faint (or gone, if set to). */
export function ExitPerform({ awake, onExit }: { awake: boolean; onExit: () => void }) {
  return <button className={`exit-perform ${awake ? "awake" : exitFades() ? "gone" : ""}`} onClick={onExit}>✕ Exit</button>;
}

export function ExitFadeToggle() {
  const [on, setOn] = useState(exitFades());
  return <Toggle label="Hide Exit button when idle" tip="In Perform, a faint Exit button stays in the corner. Turn this on if this screen is mirrored to the projector and the button shows on the wall. Touch the screen or move the mouse and it comes back." value={on} onChange={(v) => { setExitFades(v); setOn(v); }} />;
}
