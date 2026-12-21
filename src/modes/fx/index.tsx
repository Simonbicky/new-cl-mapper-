import type { ModeDef } from "../types";
import { livebandPreset } from "./effects";
import { FxPanel, MicButton, TapButton } from "./Panel";
import type { ModeProps } from "../types";
import { FxStage } from "./Stage";

export const mode: ModeDef = { id: "fx", name: "FX", Stage: FxStage, Panel: FxPanel, Quick: (p: ModeProps) => <><TapButton {...p} /><MicButton toast={p.toast} /></>, seed: () => ({ fx: livebandPreset() }) };
