import type { ModeId } from "../store/session";

/** Tabs always shown; the rest sit behind "In progress", in this order. */
export const MAIN_TABS: ModeId[] = ["frames"];
export const MORE_TABS: ModeId[] = ["ghost", "railway", "scene"];
export const TAB_NAMES: Partial<Record<ModeId, string>> = { frames: "Map", railway: "Railway", scene: "3D scene", ghost: "Ghost" };
