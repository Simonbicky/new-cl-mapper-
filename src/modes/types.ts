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
};
export type ModeDef = { id: ModeId; name: string; Stage: FC<ModeProps>; Panel: FC<ModeProps>; Quick?: FC<ModeProps>; seed?: () => Partial<Session> };
