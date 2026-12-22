// The output window: just the picture, kept in step with the control window on the same device.
import { useEffect, useState } from "react";
import { MODES } from "../modes";
import { lastSessionId, loadSession } from "../store/db";
import type { Session } from "../store/session";
import { withDefaults } from "../store/useSession";
import { listen, post } from "./bus";
import { OutputWrap } from "./OutputWrap";
import { outputOf } from "./useLive";
import { useLoops } from "../media/useLoops";

export function OutputApp() {
  const [s, setS] = useState<Session | null>(null);
  const [hint, setHint] = useState(true);
  useEffect(() => {
    lastSessionId().then((id) => (id ? loadSession(id) : undefined)).then((x) => x && setS((cur) => cur ?? withDefaults(x)));
    const off = listen((m) => { if (m.type === "session") setS(withDefaults(m.session)); });
    post({ type: "hello" });
    const t = setTimeout(() => setHint(false), 6000);
    return () => { off(); clearTimeout(t); };
  }, []);
  useLoops(s);
  if (!s) return <div className="stage" />;
  const def = MODES.find((m) => m.id === s.mode)!;
  const noop = () => {};
  return (
    <div className="perform" onClick={() => { document.documentElement.requestFullscreen?.().catch(() => {}); setHint(false); }}>
      <OutputWrap o={outputOf(s)} active blackout={s.frames.blackout}>
        <def.Stage session={s} update={noop} advanced={false} perform toast={noop} setFocusRight={noop} openSheet={noop} />
      </OutputWrap>
      {hint && <div className="out-hint">Output window · drag it onto the projector's screen, then click to go full screen</div>}
    </div>
  );
}
