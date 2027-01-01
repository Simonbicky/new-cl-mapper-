import { describe, expect, it } from "vitest";
import { History } from "../src/store/history";

describe("undo and playing cues", () => {
  it("a played cue is kept as one step, and the edit before it is still there", () => {
    const h = new History<string>(); h.record("start", 0); h.mark("edited"); // edit, then the first of many cues
    expect(h.undo("cue 9")).toBe("edited"); expect(h.undo("edited")).toBe("start"); expect(h.redo("start")).toBe("edited");
  });
});
