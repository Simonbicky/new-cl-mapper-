import { Btn, Group, Toggle } from "../shell/ui";
import type { Session } from "../store/session";
import { closeProjector, openProjector, useProjector } from "./projector";
import { outputOf } from "./useLive";

/** Edit here; the projector shows only the finished picture. */
export function ProjectorPanel({ session, update, toast }: { session: Session; update: (p: Partial<Session>) => void; toast: (m: string) => void }) {
  const on = useProjector(), o = outputOf(session);
  return (
    <Group title="Projector screen" tip="Opens a second window that shows only the finished picture: no buttons, dots or menus. Put it on the projector and keep editing here. Every change shows on the wall straight away.">
      <p className={on ? "ok-line" : "note"}>{on ? "✓ The projector window is open. Keep editing here." : "Your editing screen stays on the laptop. The projector shows only the finished picture."}</p>
      <div className="btns">
        <Btn kind={on ? undefined : "primary"} onClick={async () => toast(await openProjector())}>{on ? "Bring it to the front" : "Open on the projector"}</Btn>
        {on && <Btn onClick={closeProjector}>Close it</Btn>}
      </div>
      <Toggle label="Outlines on the wall" tip="Shows each shape's outline on the projector, and dots on the one you've picked, so you can line up empty shapes with the real thing. Turns itself off in Perform." value={!!o.guides} onChange={(guides) => update({ output: { ...o, guides } })} />
      {!on && <p className="note"><b>First:</b> plug the projector into the laptop and set it to <b>extend</b> the display, not mirror it. On a Mac: System Settings › Displays, choose the projector, then Use as: Extended display. On Windows: press Windows + P, then Extend.</p>}
    </Group>
  );
}
