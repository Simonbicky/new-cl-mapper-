// Listens to MIDI gear and fires cues. Chrome and Edge on a computer (and Android); not iPhones.
import { useCallback, useEffect, useRef, useState } from "react";
import type { MidiDo, Session } from "../store/session";
import { midiDo, midiGate, midiName, readMidi, teach, type MidiMsg } from "./midi";

export type MidiState = { state: "off" | "asking" | "on" | "unsupported" | "blocked"; inputs: string[] };
const can = () => typeof navigator !== "undefined" && "requestMIDIAccess" in navigator;

export function useMidi(cur: { current: Session | null }, update: (p: Partial<Session>) => void, run: (d: MidiDo) => void) {
  const [on, setOnState] = useState(() => localStorage.getItem("tfdemo-midi") === "1");
  const [status, setStatus] = useState<MidiState>({ state: can() ? "off" : "unsupported", inputs: [] });
  const [last, setLast] = useState<{ text: string; did: MidiDo | null; taught?: boolean; n: number } | null>(null);
  const [learning, setLearning] = useState<MidiDo | null>(null);
  const learn = useRef(learning); learn.current = learning;
  const act = useRef(run); act.current = run;
  const up = useRef(update); up.current = update;
  const setOn = (v: boolean) => { localStorage.setItem("tfdemo-midi", v ? "1" : "0"); setOnState(v); if (!v) setLearning(null); };

  const got = useCallback((m: MidiMsg) => {
    const s = cur.current; if (!s) return;
    const note = (did: MidiDo | null, taught?: boolean) => setLast((l) => ({ text: midiName(m), did, taught, n: (l?.n ?? 0) + 1 }));
    if (learn.current) { const d = learn.current; learn.current = null; setLearning(null); up.current({ midi: teach(s.midi, m, d) }); return note(d, true); }
    const d = midiDo(s, m); note(d); if (d) act.current(d);
  }, []);

  useEffect(() => {
    if (!on || !can()) { setStatus({ state: can() ? "off" : "unsupported", inputs: [] }); return; }
    let over = false, access: MIDIAccess | null = null;
    const gate = midiGate();
    const hear = (e: MIDIMessageEvent) => { const m = e.data && readMidi(e.data); if (m && gate(m, performance.now())) got(m); };
    const plug = () => { // gear can be plugged in, or drop out and come back, mid-show
      if (over || !access) return;
      const ins = [...access.inputs.values()].filter((i) => i.state === "connected");
      ins.forEach((i) => { i.onmidimessage = hear; });
      setStatus({ state: "on", inputs: ins.map((i) => i.name || "MIDI input") });
    };
    setStatus({ state: "asking", inputs: [] });
    navigator.requestMIDIAccess().then((a) => { if (over) return; access = a; a.onstatechange = plug; plug(); }, () => { if (!over) setStatus({ state: "blocked", inputs: [] }); });
    return () => { over = true; if (access) { access.onstatechange = null; access.inputs.forEach((i) => { i.onmidimessage = null; }); } };
  }, [on, got]);
  return { on, setOn, status, last, learning, setLearning };
}
export type Midi = ReturnType<typeof useMidi>;
