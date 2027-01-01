// The output window: just the picture, kept in step with the control window on the same device.
import { useEffect, useState } from "react";
import { MODES } from "../modes";
import { lastSessionId, loadSession } from "../store/db";
import type { Session } from "../store/session";
import { withDefaults } from "../store/useSession";
import { listen, post } from "./bus";
import { passSound } from "../modes/fx/audio";
import { surfaceOutline } from "../modes/frames/warp";
import { OutputWrap } from "./OutputWrap";
import { outputOf } from "./useLive";
import { useLoops } from "../media/useLoops";

export function OutputApp() {
  const [s, setS] = useState<Session | null>(null);
  const [hint, setHint] = useState(true);
  useEffect(() => {
    lastSessionId().then((id) => (id ? loadSession(id) : undefined)).then((x) => x && setS((cur) => cur ?? withDefaults(x)));
    const off = listen((m) => {
      if (m.type === "session") setS(withDefaults(m.session));
      else if (m.type === "sound") passSound(m);
      else if (m.type === "close") window.close();
    });
    const alive = () => post({ type: "alive" }), bye = () => post({ type: "bye" }), beat = setInterval(alive, 2000);
    alive(); window.addEventListener("pagehide", bye);
    document.title = "Tree Frames: projector";
    post({ type: "hello" });
    return () => { off(); clearInterval(beat); window.removeEventListener("pagehide", bye); };
  }, []);
  useLoops(s);
  if (!s) return <div className="stage" />;
  const def = MODES.find((m) => m.id === s.mode)!;
  const noop = () => {};
  return (
    <div className={`perform ${hint ? "" : "no-cursor"}`} onClick={() => { document.documentElement.requestFullscreen?.().catch(() => {}); setHint(false); }}>
      <OutputWrap o={outputOf(s)} active blackout={s.frames.blackout}>
        <def.Stage session={s} update={noop} advanced={false} perform toast={noop} setFocusRight={noop} openSheet={noop} />
        {outputOf(s).guides && s.mode === "frames" && !s.frames.ruler && <Guides s={s} />}
      </OutputWrap>
      {hint && <div className="out-hint">Drag this window onto the projector's screen, then click here to fill it</div>}
    </div>
  );
}

/** Outlines for lining up with the wall, and dots on the shape being edited. */
function Guides({ s }: { s: Session }) {
  const { surfaces, sel, selCorner } = s.frames, picked = surfaces.find((x) => x.id === sel);
  return (
    <div className="wall-guides">
      <svg viewBox="0 0 1 1" preserveAspectRatio="none">{surfaces.map((x) => <polygon key={x.id} className={x.id === sel ? "on" : ""} points={surfaceOutline(x).map((p) => `${p.x},${p.y}`).join(" ")} />)}</svg>
      {picked && (picked.mesh?.pts ?? picked.corners).map((c, i) => <i key={i} className={!picked.mesh && i === selCorner ? "on" : ""} style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%` }} />)}
    </div>
  );
}
