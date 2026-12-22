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
  openSheet: () => void;
  peekSheet?: () => void; // show the stage after adding something
  /** Live show controls (cues, phone remote), when the shell has them. */
  live?: import("../live/useLive").Live;
  /** Hide the controls, e.g. so the person can tap on the stage. */
  closeSheet?: () => void;
};
export type ModeDef = { id: ModeId; name: string; Stage: FC<ModeProps>; Panel: FC<ModeProps>; Quick?: FC<ModeProps>; seed?: () => Partial<Session> };
