import { mode as frames } from "./frames";
import { mode as ghost } from "./ghost";
import type { ModeDef } from "./types";
import { TABS } from "./order";

const ALL = [frames, ghost];
/** FX lives inside Map. */
export const MODES: ModeDef[] = TABS.map((id) => ALL.find((m) => m.id === id)!);
