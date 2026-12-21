import type { ModeDef } from "../types";
import { ardeeBox } from "./optics";
import { ghostForSpace } from "./auto";
import { GhostPanel } from "./Panel";
import { GhostStage } from "./Stage";

export const mode: ModeDef = { id: "ghost", name: "Ghost", Stage: GhostStage, Panel: GhostPanel, seed: () => ({ ghost: { ...ardeeBox(), ...ghostForSpace("box") } }) };
