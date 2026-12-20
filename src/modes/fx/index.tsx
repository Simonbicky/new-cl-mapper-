import type { ModeDef } from "../types";
import { livebandPreset } from "./effects";
import { FxPanel, TapButton } from "./Panel";
import { FxStage } from "./Stage";

export const mode: ModeDef = { id: "fx", name: "FX", Stage: FxStage, Panel: FxPanel, Quick: TapButton, seed: () => ({ fx: livebandPreset() }) };
