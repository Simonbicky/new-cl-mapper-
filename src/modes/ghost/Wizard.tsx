// The ghost set-up questions, one at a time: what you're projecting with, your space, what you're
// projecting, and where the audience is. Then it builds the whole rig.
import { MediaPicker } from "../../media/MediaPicker";
import { Pic, type PicId } from "../../shell/Pic";
import { Btn, Group } from "../../shell/ui";
import type { GhostState } from "../../store/session";
import type { ModeProps } from "../types";
import { autoFor, bestSide, ghostForSpace, SPACES } from "./auto";

const STEPS = ["What are you projecting with?", "What's your space?", "What are you projecting?", "Where will the audience be?"];

export function GhostWizard({ session, update, toast }: ModeProps) {
  const g = session.ghost, st = g.setup ?? { step: 0 };
  const set = (p: Partial<GhostState>) => update({ ghost: { ...g, ...p } });
  const to = (p: Partial<NonNullable<GhostState["setup"]>>) => set({ setup: { ...st, ...p } });
  const finish = (seated: boolean) => {
    const space = st.space ?? (st.device === "projector" ? "room" : "box"), device = st.device ?? SPACES.find((s) => s.id === space)!.device;
    const base = ghostForSpace(space, g);
    const auto = { ...autoFor(space), device, seated, photoId: g.auto?.photoId, view: "plan" as const };
    set({ ...base, auto: { ...auto, side: bestSide(auto) }, source: device, fig: { ...g.fig, flip: device === "phone" }, setup: undefined });
    toast("Set up! Drag the viewer and the ghost on the plan.");
  };
  const choice = (on: boolean, title: string, note: string, onClick: () => void, icon: PicId, disabled = false) => (
    <button className={`choice ${on ? "on" : ""}`} disabled={disabled} onClick={onClick}>
      <span className="choice-icon"><Pic id={icon} size={28} /></span>
      <span><b>{title}</b><small>{note}</small></span>
    </button>
  );

  return (
    <Group title={`Step ${st.step + 1} of 4`}>
      <div className="wizard-dots">{STEPS.map((_, i) => <span key={i} className={i <= st.step ? "on" : ""} />)}</div>
      <h3 className="wizard-q">{STEPS[st.step]}</h3>

      {st.step === 0 && <div className="choices">
        {choice(st.device === "phone", "A phone, laid flat", "The classic tabletop ghost. The phone lies screen-up under a sheet of clear plastic. Ghost about 14 cm tall.", () => to({ device: "phone", space: "box", step: 1 }), "phone")}
        {choice(st.device === "projector", "The NEC projector", "For a person-sized ghost in a room or on a stage. It shines onto a screen hidden to one side.", () => to({ device: "projector", space: st.space === "box" ? undefined : st.space, step: 1 }), "projector")}
      </div>}

      {st.step === 1 && <div className="choices">
        {st.device === "phone" && <p className="note">With a phone the ghost is small — rooms and stages suit the projector better.</p>}
        {SPACES.map((s) => choice(st.space === s.id, s.label, s.id === "box" && st.device === "projector" ? "Too small for the projector." : s.blurb.replace(/ (Phone inside|Projector)\.$/, ""),
          () => to({ space: s.id, step: 2 }), s.id === "box" ? "box" : s.id === "room" ? "sofa" : "mic", s.id === "box" && st.device === "projector"))}
      </div>}

      {st.step === 2 && <>
        <p className="note">A video on a pure black background works best — black turns invisible. Or turn a photo into a ghost, or use the live camera.</p>
        <MediaPicker value={g.mediaId} onPick={(id) => set({ mediaId: id })} accept="video/*,image/*" toast={toast} />
        <div className="btns"><Btn kind="primary" onClick={() => to({ step: 3 })}>{g.mediaId ? "Next" : "Skip for now"}</Btn></div>
      </>}

      {st.step === 3 && <div className="choices">
        {choice(false, "Sitting", "At tables, in a seat, or on the floor.", () => finish(true), "chair")}
        {choice(false, "Standing", "A crowd on their feet, or walking past.", () => finish(false), "person")}
      </div>}

      {st.step > 0 && <div className="btns"><Btn onClick={() => to({ step: st.step - 1 })}>◀ Back</Btn></div>}
    </Group>
  );
}
