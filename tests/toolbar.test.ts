import { describe, expect, it } from "vitest";
import { BAR, barFor, toolStillFits } from "../src/shell/tools";
import { makeSurface, nudgeShape, rect } from "../src/modes/frames/model";
import { newSession } from "../src/store/session";
import type { FramesState } from "../src/store/session";

const s = makeSurface("rect", rect(0.2, 0.2, 0.4, 0.4), "A");
const at = (p: Partial<FramesState>) => { const n = newSession("frames"); return barFor({ ...n, frames: { ...n.frames, surfaces: [s], ...p } }); };

describe("toolbar", () => {
  it("follows what is selected", () => {
    expect(at({})).toBe("idle");
    expect(at({ sel: s.id })).toBe("shape");
    expect(at({ sel: s.id, selCorner: 0 })).toBe("corner");
    expect(at({ shapeDraft: [] })).toBe("draw");
    expect(at({ picking: true })).toBe("pick");
    expect(barFor(newSession("scene"))).toBe("other");
  });
  it("ignores a corner left over from a shape that is gone", () => expect(at({ sel: "gone", selCorner: 2 })).toBe("idle"));
  it("always has a way to undo while editing", () => { for (const b of ["idle", "shape", "corner", "other"] as const) expect(BAR[b]).toContain("undo"); });
  it("closes shape tools when the shape is let go", () => {
    expect(toolStillFits("mask", "idle")).toBe(false);
    expect(toolStillFits("mask", "corner")).toBe(true);
    expect(toolStillFits("add", "shape")).toBe(false);
  });
});

describe("nudgeShape", () => {
  it("moves only the chosen corner", () => { const n = nudgeShape(s, 1, 1, 0); expect(n.corners[1].x).toBeCloseTo(0.601); expect(n.corners[0]).toEqual(s.corners[0]); });
  it("leaves a locked shape alone", () => { const l = { ...s, locked: true }; expect(nudgeShape(l, 1, 5, 5)).toBe(l); });
});
