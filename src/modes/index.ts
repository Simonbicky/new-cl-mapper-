import { mode as frames } from "./frames";
import { mode as ghost } from "./ghost";
import { mode as scene } from "./scene";
import { mode as fx } from "./fx";
import { mode as railway } from "./railway";
import type { ModeDef } from "./types";

export const MODES: ModeDef[] = [frames, railway, ghost, scene, fx];
/** Tabs always shown; the rest sit behind "More". */
export const MAIN_TABS = ["frames", "railway", "ghost"];
