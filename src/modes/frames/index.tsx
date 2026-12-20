import type { ModeDef } from "../types";
import { threeFrames } from "./model";
import { FramesPanel } from "./Panel";
import { FramesStage } from "./Stage";

export const mode: ModeDef = { id: "frames", name: "Frames", Stage: FramesStage, Panel: FramesPanel, seed: () => ({ frames: threeFrames() }) };
