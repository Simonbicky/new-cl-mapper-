import { describe, expect, it, vi } from "vitest";
vi.hoisted(() => { (globalThis as any).document ??= { createElement: () => ({ getContext: () => null, setAttribute() {}, addEventListener() {} }) }; });
import { autoNext, captureCue, combineCues, stepOf } from "../src/live/cues";
import { threeFrames } from "../src/modes/frames/model";
import { newSession, type Cue } from "../src/store/session";

const s = { ...newSession("frames"), frames: threeFrames() };
const cue = (name: string, hold?: number): Cue => ({ ...captureCue(s, name), hold });

describe("timed cues", () => {
  it("a cue with no time waits for GO", () => expect(autoNext([cue("A"), cue("B", 5)], 0, 0, false)).toBeNull());
  it("a timed cue moves to the next one by itself", () => expect(autoNext([cue("A", 5), cue("B")], 0, 0, false)).toEqual({ idx: 1, step: 0 }));
  it("the end of the list stops, unless looping", () => {
    const l = [cue("A", 5), cue("B", 5)];
    expect(autoNext(l, 1, 0, false)).toBeNull();
    expect(autoNext(l, 1, 0, true)).toEqual({ idx: 0, step: 0 });
  });
  it("a combined cue keeps every step, its fades and times", () => {
    const one = combineCues([cue("A", 5), { ...cue("B", 10), fade: 2 }], "Intro");
    expect(one.name).toBe("Intro");
    expect(one.steps!.map((x) => [x.name, x.hold, x.fade])).toEqual([["A", 5, 1], ["B", 10, 2]]);
    expect(one.hold).toBe(10); // after its last step, behaves like that step
  });
  it("combining a list that already has a combined cue flattens it", () => {
    const inner = combineCues([cue("A", 1), cue("B", 1)], "AB");
    expect(combineCues([inner, cue("C", 2)], "All").steps!.map((x) => x.name)).toEqual(["A", "B", "C"]);
  });
  it("a combined cue plays its steps in turn, then moves on", () => {
    const l = [combineCues([cue("A", 5), cue("B", 5)], "AB"), cue("C")];
    expect(autoNext(l, 0, 0, false)).toEqual({ idx: 0, step: 1 });
    expect(autoNext(l, 0, 1, false)).toEqual({ idx: 1, step: 0 });
    expect(stepOf(l[0], 1).name).toBe("B");
  });
  it("a step with no time inside a combined cue waits there", () => {
    const l = [combineCues([cue("A"), cue("B", 5)], "AB")];
    expect(autoNext(l, 0, 0, false)).toBeNull();
  });
});
