import type { ModeDef } from "../types";
import { blank } from "./model";
import { FramesPanel } from "./Panel";
import { FramesStage } from "./Stage";

export const mode: ModeDef = { id: "frames", name: "Stage", Stage: FramesStage, Panel: FramesPanel, seed: () => ({ frames: blank() }) };
