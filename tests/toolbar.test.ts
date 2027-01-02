import { describe, expect, it } from "vitest";
import { BAR, barFor, hasAdvanced, isPage, toolStillFits } from "../src/shell/tools";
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
    expect(barFor(newSession("ghost"))).toBe("other");
  });
  it("ignores a corner left over from a shape that is gone", () => expect(at({ sel: "gone", selCorner: 2 })).toBe("idle"));
  it("always has a way to undo while editing", () => { for (const b of ["idle", "shape", "corner", "other"] as const) expect(BAR[b]).toContain("undo"); });
  it("makes way for whole pages, not for the stage's own tools", () => {
    for (const t of ["modes", "band", "sensory"] as const) expect(isPage(t, "frames")).toBe(true);
    for (const t of ["show", "live", "out"] as const) expect(isPage("panel", t)).toBe(true);
    expect(isPage("panel", "ghost")).toBe(false); expect(isPage("media", "frames")).toBe(false); expect(isPage(null, "frames")).toBe(false);
  });
  it("offers Advanced only where it does something", () => {
    const n = newSession("frames"), one = { ...n, frames: { ...n.frames, surfaces: [s], sel: s.id } };
    for (const t of ["add", "shapes", "more", "backdrop", "band", "sensory", "modes"] as const) expect(hasAdvanced(t, "frames", one)).toBe(false);
    for (const t of ["show", "live", "out"] as const) expect(hasAdvanced("panel", t, one)).toBe(false);
    for (const t of ["warp", "look"] as const) expect(hasAdvanced(t, "frames", one)).toBe(true);
    expect(hasAdvanced("media", "frames", one)).toBe(false); expect(hasAdvanced("mask", "frames", one)).toBe(false);
    expect(hasAdvanced("panel", "ghost", newSession("ghost"))).toBe(true);
  });
  it("closes shape tools when the shape is let go", () => {
    expect(toolStillFits("mask", "idle")).toBe(false);
    expect(toolStillFits("mask", "corner")).toBe(true);
    expect(toolStillFits("add", "shape")).toBe(false);
    expect(toolStillFits("shapes", "shape")).toBe(true); // picking from the list must not close the list
  });
});

describe("nudgeShape", () => {
  it("moves only the chosen corner", () => { const n = nudgeShape(s, 1, 1, 0); expect(n.corners[1].x).toBeCloseTo(0.601); expect(n.corners[0]).toEqual(s.corners[0]); });
  it("leaves a locked shape alone", () => { const l = { ...s, locked: true }; expect(nudgeShape(l, 1, 5, 5)).toBe(l); });
});
