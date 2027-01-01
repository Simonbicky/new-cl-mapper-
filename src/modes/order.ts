import type { ModeId } from "../store/session";

/** Tabs always shown; the rest sit behind "More", in this order. */
export const MAIN_TABS: ModeId[] = ["frames", "railway"];
export const MORE_TABS: ModeId[] = ["scene", "ghost"];
export const TAB_NAMES: Partial<Record<ModeId, string>> = { frames: "Map", railway: "Railway", scene: "3D scene", ghost: "Ghost" };
