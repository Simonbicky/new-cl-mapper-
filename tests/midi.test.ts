import { describe, expect, it } from "vitest";
import { findCue, midiDo, midiGate, midiName, readMidi, teach } from "../src/live/midi";
import { captureCue } from "../src/live/cues";
import { newSession, type Session } from "../src/store/session";

const show = (): Session => { const s = newSession(); return { ...s, cues: ["A", "B", "C"].map((n) => captureCue(s, n)), scenes: [{ id: "sc", name: "Intro", cues: [captureCue(s, "X")] }] }; };
const pc = (n: number, ch = 1) => readMidi([0xc0 + ch - 1, n])!;

describe("MIDI", () => {
  it("reads notes, programs and controls, and ignores the rest", () => {
    expect(readMidi([0x92, 60, 100])).toEqual({ type: "note", ch: 3, num: 60, value: 100 });
    expect(readMidi([0x92, 60, 0])).toBeNull(); expect(readMidi([0x82, 60, 64])).toBeNull(); expect(readMidi([0xf8])).toBeNull(); expect(readMidi([0xb0, 123, 0])).toBeNull();
    expect(midiName(pc(4))).toBe("Program 5, channel 1"); expect(midiName(readMidi([0x90, 60, 1])!)).toBe("Note C4 (60), channel 1");
  });
  it("program 2 plays cue 2 on any channel, and nothing past the end", () => {
    const s = show();
    expect(midiDo(s, pc(1, 7))).toEqual({ act: "cue", id: s.cues![1].id }); expect(midiDo(s, pc(9))).toBeNull();
    expect(midiDo({ ...s, midiPrograms: false }, pc(1))).toBeNull();
    expect(midiDo({ ...s, playing: "sc" }, pc(0))).toEqual({ act: "cue", id: s.scenes![0].cues[0].id });
  });
  it("a taught message wins, and one message does one thing", () => {
    const s = show(), one = teach(undefined, pc(1), { act: "go" });
    expect(midiDo({ ...s, midi: one }, pc(1))).toEqual({ act: "go" });
    const two = teach(one, pc(1), { act: "stop" }); expect(two).toHaveLength(1); expect(two[0].do).toEqual({ act: "stop" });
    expect(teach(two, pc(5), { act: "stop" })).toHaveLength(1);
  });
  it("a taught cue is still found after being moved", () => {
    const s = show(), id = s.cues![0].id, moved = { ...s, cues: [...s.cues!].reverse() };
    expect(findCue(moved, id)).toEqual({ idx: 2, playing: null }); expect(findCue(s, s.scenes![0].cues[0].id)).toEqual({ idx: 0, playing: "sc" }); expect(findCue(s, "gone")).toBeNull();
  });
  it("one press fires once", () => {
    const g = midiGate(), cc = (v: number) => ({ type: "cc" as const, ch: 1, num: 20, value: v });
    expect(g(pc(1), 0)).toBe(true); expect(g(pc(1), 20)).toBe(false); expect(g(pc(1), 500)).toBe(true);
    expect([10, 50, 70, 90, 127].map((v, i) => g(cc(v), i * 20))).toEqual([false, false, true, false, false]);
    expect(g(cc(127), 2000)).toBe(true); // a pedal that only ever sends 127
  });
});
