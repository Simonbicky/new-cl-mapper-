import { MediaView } from "../../media/MediaPicker";
import type { GhostAuto, GhostState } from "../../store/session";
import type { ModeProps } from "../types";
import { autoFor } from "./auto";
import { Plan2D } from "./Plan2D";
import { Room3D } from "./Room3D";

/** Older saves have no guided set-up: work one out from their preset. */
export const autoOf = (g: GhostState): GhostAuto => g.auto ?? { ...autoFor(g.source === "projector" ? "room" : "box"), photoId: g.backdropId };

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

export function GhostStage({ session, update, perform }: ModeProps) {
  const g = session.ghost, a = autoOf(g);
  const view = perform ? "output" : a.view;
  const set = (next: GhostAuto) => update({ ghost: { ...g, auto: next } });
  const tag = { plan: "Plan — drag the viewer, the ghost and the projector", "3d": "3D — drag to look around", eye: a.photoId ? "Viewer's view — over your photo" : "Viewer's view", output: g.source === "phone" ? "Output — lay the phone screen-up under the pane" : "Output — what the projector shows" }[view];
  return (
    <>
      {view === "output" ? <Output g={g} />
        : view === "plan" ? <div className="stage ghost-plan"><Plan2D a={a} onChange={set} editing={!perform} /></div>
        : <Room3D a={a} mediaId={g.mediaId} mode={view} />}
      {!perform && <div className="view-tag">{tag}</div>}
    </>
  );
}
