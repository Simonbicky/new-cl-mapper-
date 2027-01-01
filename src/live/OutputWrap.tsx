import { useEffect, useState, type ReactNode } from "react";
import type { OutputSettings } from "../store/session";
import { listen } from "./bus";

/** Flip, rotate and dim the whole picture — only when performing or in the output window. */
export function OutputWrap({ o, active, blackout, box, children }: { /** Laptop layout: where the picture sits while editing. */ box?: React.CSSProperties; o: OutputSettings; active: boolean; blackout: boolean; children: ReactNode }) {
  const turned = active && (o.rotate === 90 || o.rotate === 270);
  const t = active ? `${turned ? "translate(-50%,-50%) " : ""}rotate(${o.rotate}deg) scale(${o.flipH ? -1 : 1},${o.flipV ? -1 : 1})` : undefined;
  return (
    <div className={`out-wrap ${turned ? "turned" : ""} ${box ? "boxed" : ""}`} style={active ? { transform: t, filter: o.brightness !== 1 ? `brightness(${o.brightness})` : undefined } : box}>
      {children}
      {active && blackout && <div className="blackout global" />}
      <FadeOverlay />
    </div>
  );
}

/** Dips to black and back when a cue with a fade runs. */
export function FadeOverlay() {
  const [st, setSt] = useState<{ op: number; ms: number }>({ op: 0, ms: 0 });
  useEffect(() => listen((m) => {
    if (m.type !== "fade") return;
    setSt({ op: 1, ms: m.ms / 2 });
    setTimeout(() => setSt({ op: 0, ms: m.ms / 2 }), m.ms / 2 + 20);
  }), []);
  return <div className="fade-ov" style={{ opacity: st.op, transition: `opacity ${st.ms}ms ease-in-out` }} />;
}
