import type { FC } from "react";
import type { ModeId, Session } from "../store/session";

export type ModeProps = {
  /** The 3D scene only: drawn behind the Map, so it must not throw the Map too. */ backdrop?: boolean;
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
  /** A finger is dragging on the stage: the toolbar gets out of the way. */
  setBusy?: (busy: boolean) => void;
  peekSheet?: () => void; // show the stage after adding something
  /** Live show controls (cues, phone remote), when the shell has them. */
  live?: import("../live/useLive").Live;
  /** Hide the controls, e.g. so the person can tap on the stage. */
  closeSheet?: () => void;
};
export type ModeDef = { id: ModeId; name: string; Stage: FC<ModeProps>; Panel: FC<ModeProps>; seed?: () => Partial<Session> };
