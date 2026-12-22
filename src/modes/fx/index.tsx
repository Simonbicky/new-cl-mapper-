import type { ModeDef } from "../types";
import { livebandPreset } from "./effects";
import { FxPanel } from "./Panel";
import { FxStage } from "./Stage";

export const mode: ModeDef = { id: "fx", name: "FX", Stage: FxStage, Panel: FxPanel, seed: () => ({ fx: livebandPreset() }) };
