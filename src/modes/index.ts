import { mode as frames } from "./frames";
import { mode as ghost } from "./ghost";
import { mode as scene } from "./scene";
import { mode as fx } from "./fx";
import { mode as railway } from "./railway";
import type { ModeDef } from "./types";

export const MODES: ModeDef[] = [frames, ghost, scene, fx, railway];
