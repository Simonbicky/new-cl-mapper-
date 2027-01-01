import { describe, expect, it, vi } from "vitest";
vi.hoisted(() => { (globalThis as any).document ??= { createElement: () => ({ getContext: () => null, setAttribute() {}, addEventListener() {} }) }; });
import { autoNext, captureCue, cuesIn, isSaved, isStopped, openScene, saveScene, sceneNote, stepOf, stopped } from "../src/live/cues";
import { threeFrames } from "../src/modes/frames/model";
import { newSession, type Cue } from "../src/store/session";

const s = { ...newSession("frames"), frames: threeFrames() };
const cue = (name: string, hold?: number): Cue => ({ ...captureCue(s, name), hold });

// shows saved before Scenes existed can hold one cue made of several looks
const combined = (cues: Cue[]): Cue => ({ ...cues[0], id: "x", steps: cues, hold: cues.at(-1)!.hold });

describe("timed cues", () => {
  it("a cue with no time waits for GO", () => expect(autoNext([cue("A"), cue("B", 5)], 0, 0, false)).toBeNull());
  it("a timed cue moves to the next one by itself", () => expect(autoNext([cue("A", 5), cue("B")], 0, 0, false)).toEqual({ idx: 1, step: 0 }));
  it("the end of the list stops, unless looping", () => {
    const l = [cue("A", 5), cue("B", 5)];
    expect(autoNext(l, 1, 0, false)).toBeNull();
    expect(autoNext(l, 1, 0, true)).toEqual({ idx: 0, step: 0 });
  });
  it("a combined cue plays its steps in turn, then moves on", () => {
    const l = [combined([cue("A", 5), cue("B", 5)]), cue("C")];
    expect(autoNext(l, 0, 0, false)).toEqual({ idx: 0, step: 1 });
    expect(autoNext(l, 0, 1, false)).toEqual({ idx: 1, step: 0 });
    expect(stepOf(l[0], 1).name).toBe("B");
  });
  it("a step with no time inside a combined cue waits there", () => {
    const l = [combined([cue("A"), cue("B", 5)])];
    expect(autoNext(l, 0, 0, false)).toBeNull();
  });
  it("a cue set to stop doesn't move on, even when looping", () => expect(autoNext([{ ...cue("A", 5), end: "stop" }, cue("B")], 0, 0, true)).toBeNull());
  it("stopped is black with no cue on, and leaves the shapes alone", () => {
    const on = { ...s, cueIdx: 1 }, off = { ...on, ...stopped(on) };
    expect(isStopped(on)).toBe(false); expect(isStopped(off)).toBe(true); expect(off.frames.surfaces).toBe(on.frames.surfaces); expect(isStopped({ ...off, cueIdx: 0 })).toBe(false);
  });
});

describe("scenes", () => {
  const w = { ...s, cues: [cue("A", 5), cue("B", 10)], cueLoop: true };
  it("a saved scene is its own copy, apart from the cues it came from", () => {
    const x = saveScene(w, "Intro"); w.cues[0].frames.blackout = true; expect(x.cues[0].frames.blackout).toBe(false); w.cues[0].frames.blackout = false;
    expect(x.cues.map((c) => c.name)).toEqual(["A", "B"]); expect(x.cues[0].id).not.toBe(w.cues[0].id); expect(x.loop).toBe(true); expect(sceneNote(x)).toBe("2 cues · 15s · loops");
  });
  it("GO works through whichever is playing", () => {
    const x = saveScene({ ...w, cues: [cue("S")] }, "Song"), t = { ...w, scenes: [x] };
    expect(cuesIn(t)).toBe(w.cues); expect(cuesIn({ ...t, playing: x.id })[0].name).toBe("S"); expect(cuesIn({ ...t, playing: "gone" })).toEqual([]); expect(sceneNote(x)).toBe("1 cue · waits for GO · loops");
  });
  it("knows when the working cues aren't saved, and opening one makes them match", () => {
    const x = saveScene(w, "Intro"); expect(isSaved(w)).toBe(false); expect(isSaved({ ...w, scenes: [x] })).toBe(true); expect(isSaved({ ...w, cues: [cue("New")], scenes: [x] })).toBe(false); expect(isSaved({ ...w, cues: [] })).toBe(true);
    const o = { ...w, scenes: [x], ...openScene(x) }; expect(isSaved(o)).toBe(true); expect(o.playing).toBeUndefined(); expect(o.cues![0].id).not.toBe(x.cues[0].id);
  });
});
