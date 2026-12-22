import { mode as frames } from "./frames";
import { mode as ghost } from "./ghost";
import { mode as scene } from "./scene";
import { mode as railway } from "./railway";
import type { ModeDef } from "./types";
import { MAIN_TABS, MORE_TABS } from "./order";

export { MAIN_TABS };
const ALL = [frames, railway, scene, ghost];
/** Main tabs first, then the "More" ones in their set order (FX now lives inside Map). */
export const MODES: ModeDef[] = [...MAIN_TABS, ...MORE_TABS].map((id) => ALL.find((m) => m.id === id)!);
