import type { ModeDef } from "../types";
import { RailwayPanel } from "./Panel";
import { RailwayStage } from "./Stage";

export const mode: ModeDef = { id: "railway", name: "Railway Walk", Stage: RailwayStage, Panel: RailwayPanel };
