import type { FC } from "react";
import type { ModeId, Session } from "../store/session";

export type ModeProps = {
  session: Session;
  update: (p: Partial<Session>) => void;
  advanced: boolean;
  perform: boolean;
  toast: (msg: string) => void;
  /** Tell the shell the thing being edited is on the right, so the button moves left. */
  setFocusRight: (right: boolean) => void;
  /** Open this tab's settings. */
  openSheet: () => void;
  /** Which short panel is open, for tabs that split their settings up. */
  section?: import("../shell/tools").ToolId | null;
  /** Top edge of the open panel in px, so the stage can slide the shape into view. */
  sheetTop?: number;
  /** Where the picked shape's buttons go when they're kept off the picture (an upright phone), or null for no room. Left out: above the shape. */
  toolsAt?: { x: number; y: number } | null;
  /** How much of the top of the stage is under buttons. */
  topClear?: number;
  /** Zoomed in: dragging an empty part of the picture moves it. */
  onPan?: (dx: number, dy: number) => void;
  /** Put the toolbar away. */
  hideTools?: () => void;
  /** Open another tool's panel. */
  openTool?: (t: import("../shell/tools").ToolId) => void;
  /** A finger is dragging on the stage: the toolbar gets out of the way. */
  setBusy?: (busy: boolean) => void;
  peekSheet?: () => void; // show the stage after adding something
  /** Live show controls (cues, phone remote), when the shell has them. */
  live?: import("../live/useLive").Live;
  /** Hide the controls, e.g. so the person can tap on the stage. */
  closeSheet?: () => void;
};
export type ModeDef = { id: ModeId; name: string; Stage: FC<ModeProps>; Panel: FC<ModeProps>; seed?: () => Partial<Session> };
