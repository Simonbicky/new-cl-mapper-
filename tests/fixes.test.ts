import { describe, expect, it } from "vitest";
import { History } from "../src/store/history";
import { unusedSongs } from "../src/live/tidySongs";
import { newSession } from "../src/store/session";
it("only songs no show uses are cleared away", () => { const s = newSession("frames"); expect(unusedSongs(["a", "b", "c"], [{ ...s, mainSong: { name: "", dur: 1, marks: [], mediaId: "a" } }, { ...s, scenes: [{ id: "x", name: "", cues: [], song: { name: "", dur: 1, marks: [], mediaId: "b" } }] }])).toEqual(["c"]); });
describe("undo and playing cues", () => {
  it("a played cue is kept as one step, and the edit before it is still there", () => {
    const h = new History<string>(); h.record("start", 0); h.mark("edited"); // edit, then the first of many cues
    expect(h.undo("cue 9")).toBe("edited"); expect(h.undo("edited")).toBe("start"); expect(h.redo("start")).toBe("edited");
  });
});
