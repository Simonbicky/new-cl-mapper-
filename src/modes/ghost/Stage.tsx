import { MediaView } from "../../media/MediaPicker";
import type { GhostAuto, GhostState } from "../../store/session";
import type { ModeProps } from "../types";
import { autoFor, brightness, rig } from "./auto";
import { Plan2D } from "./Plan2D";
import { Room3D } from "./Room3D";

/** The guided set-up (only call once it has been answered). */
export const autoOf = (g: GhostState): GhostAuto => g.auto ?? { ...autoFor(g.source === "projector" ? "room" : "box"), photoId: g.backdropId };
/** Still answering the set-up questions? Older saves without a set-up start here too. */
export const needsSetup = (g: GhostState) => !g.auto;

/** What the phone or projector plays: the ghost on pure black, flipped as the rig needs. */
function Output({ g }: { g: GhostState }) {
  const t = `translate(-50%,-50%) scale(${g.fig.scale})${g.fig.flip ? " scaleY(-1)" : ""}`;
  return (
    <div className="stage ghost-view">
      <div className="ghost-fig" style={{ left: "50%", top: "50%", transform: t }}>
        {g.mediaId ? <MediaView id={g.mediaId} fit="fit" /> : <div className="ghost-placeholder">Pick a ghost video</div>}
      </div>
    </div>
  );
}

export function GhostStage({ session, update, perform, openSheet }: ModeProps) {
  const g = session.ghost;
  if (needsSetup(g)) {
    const step = g.setup?.step ?? 0;
    return (
      <div className="stage ghost-intro">
        <div className="intro-card">
          <div className="intro-ghost" aria-hidden />
          <h2>Pepper's ghost set-up</h2>
          <p>Answer four quick questions. The app works out where the glass, the screen and the projector go, and shows you the ghost where your audience will see it.</p>
          <div className="steps">{["Projecting with", "Your space", "Your ghost", "Audience"].map((l, i) => <span key={l} className={i < step ? "done" : i === step ? "on" : ""}>{l}</span>)}</div>
          {!perform && <button className="btn primary big" onClick={openSheet}>{step ? "Carry on" : "Start"}</button>}
        </div>
      </div>
    );
  }
  const a = autoOf(g);
  const view = perform ? "output" : a.view;
  const set = (next: GhostAuto) => update({ ghost: { ...g, auto: next } });
  const tag = { plan: "Plan — drag the viewer, the ghost and the projector", "3d": "3D — drag to look around", eye: a.photoId ? "Viewer's view — over your photo" : "Viewer's view", output: g.source === "phone" ? "Output — lay the phone screen-up under the pane" : "Output — what the projector shows" }[view];
  return (
    <>
      {view === "output" ? <Output g={g} />
        : view === "plan" ? <div className="stage ghost-plan"><Plan2D a={a} onChange={set} editing={!perform} /></div>
        : <Room3D a={a} mediaId={g.mediaId} mode={view} nits={brightness(a, g.pane.material, rig(a))} />}
      {!perform && <div className="view-tag">{tag}</div>}
    </>
  );
}
