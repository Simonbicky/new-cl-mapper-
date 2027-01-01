// The band's controls on the phone remote: something to play along with.
import { useEffect, useRef, useState } from "react";
import { tapTempo } from "../modes/fx/effects";
import { breakLeft, clock } from "./band";
import { EnergyFader, HitPads } from "./HitPads";
import type { RemoteCmd, RemoteState } from "./remote";

export function useSecond(on: boolean) { const [, tick] = useState(0); useEffect(() => { if (!on) return; const t = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(t); }, [on]); }

export function BandRemote({ st, ok, send, quiet }: { st: RemoteState; ok: boolean; send: (c: RemoteCmd) => void; /** Without the buzz, for things that send a lot. */ quiet: (c: RemoteCmd) => void }) {
  const [energy, setEnergy] = useState<number | null>(null), timer = useRef(0), taps = useRef<number[]>([]);
  const held = useRef(0), next = useRef(0);
  const slide = (v: number) => { // about 20 a second, always ending on the last
    setEnergy(v); next.current = v; clearTimeout(timer.current); timer.current = window.setTimeout(() => setEnergy(null), 900);
    if (!held.current) held.current = window.setTimeout(() => { held.current = 0; quiet({ cmd: "energy", v: next.current }); }, 50);
  };
  const tap = () => {
    const now = performance.now(); if (taps.current.length && now - taps.current.at(-1)! > 2000) taps.current = [];
    taps.current = [...taps.current.slice(-3), now]; send({ cmd: "tap", bpm: tapTempo(taps.current) ?? undefined });
  };
  const left = breakLeft({ breakEnd: st.breakEnd }); useSecond(!!st.breakEnd);
  return (
    <>
      <div className="grid-label">Hit pads</div>
      <HitPads disabled={!ok} solo={!!st.solo} onSolo={() => send({ cmd: "solo", on: !st.solo })} hit={(id, on) => (on ? send : quiet)({ cmd: "pad", id, on })} />
      <div className="grid-label">Energy</div>
      <EnergyFader disabled={!ok} value={energy ?? st.energy ?? 0.5} onChange={slide} />
      <div className="btns">
        <button className="btn" disabled={!ok} onClick={tap}>Tap tempo {st.bpm ?? ""}</button>
        <button className={`btn ${st.shield ? "primary" : ""}`} aria-pressed={!!st.shield} disabled={!ok} onClick={() => send({ cmd: "shield", on: !st.shield })}>{st.shield ? "Drummer shielded" : "Shield drummer"}</button>
        {left !== null ? <button className="btn primary" disabled={!ok} onClick={() => send({ cmd: "break", mins: null })}>End break ({clock(left)})</button>
          : [15, 20, 30].map((m) => <button key={m} className="btn" disabled={!ok} onClick={() => send({ cmd: "break", mins: m })}>{m} min break</button>)}
      </div>
    </>
  );
}
