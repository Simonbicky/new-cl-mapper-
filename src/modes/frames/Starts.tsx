import type { ModeProps } from "../types";
import { stageAspect } from "../../live/projector";
import { drumKit, threeFrames } from "./model";

/** Somewhere to begin: one tap makes shapes that are already showing something, ready to drag onto the real thing. */
export function Starts({ session, update, live, toast }: ModeProps) {
  const put = (f: typeof threeFrames, msg: string) => () => { const made = f(stageAspect()); update({ frames: { ...session.frames, surfaces: made.surfaces } }); toast(msg); };
  return (
    <div className="starts" onPointerDown={(e) => e.stopPropagation()}>
      <button onClick={put(threeFrames, "Three frames. Drag each corner onto your real ones.")}><svg viewBox="0 0 48 30" aria-hidden><path d="M4 4h11v22H4zM18.5 4h11v22h-11zM33 4h11v22H33z" /></svg>Three frames</button>
      <button onClick={put(drumKit, "A drum kit. Drag each drum onto the real one.")}><svg viewBox="0 0 48 30" aria-hidden><path d="M16 17a8 8 0 1 0 16 0a8 8 0 1 0-16 0M4 15a5 2 0 1 0 10 0a5 2 0 1 0-10 0M4 15v9a5 2 0 0 0 10 0v-9M34 15a5 2 0 1 0 10 0a5 2 0 1 0-10 0M34 15v9a5 2 0 0 0 10 0v-9" /></svg>Drum kit</button>
      {live && <button onClick={() => { live.look("fairy"); toast("A backdrop. Drag its corners onto the cloth. More looks are in Band."); }}><svg viewBox="0 0 48 30" aria-hidden><path d="M4 4h40v22H4zM4 9c7 6 13 6 20 0c7 6 13 6 20 0M14 13.4v.01M34 13.4v.01M24 9v.01" /></svg>Wedding backdrop</button>}
    </div>
  );
}
