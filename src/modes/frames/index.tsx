import type { ModeDef, ModeProps } from "../types";
import { MicButton, TapButton } from "../fx/Panel";
import { blank } from "./model";
import { FramesPanel } from "./Panel";
import { FramesStage } from "./Stage";

export const mode: ModeDef = { id: "frames", name: "Stage", Stage: FramesStage, Panel: FramesPanel, Quick: (p: ModeProps) => <><TapButton {...p} /><MicButton toast={p.toast} /></>, seed: () => ({ frames: blank() }) };
