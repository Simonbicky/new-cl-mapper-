import { describe, expect, it } from "vitest";
import { addSurface, blank, threeFrames } from "../src/modes/frames/model";

describe("frames model", () => {
  it("threeFrames has 3 surfaces", () => expect(threeFrames().surfaces).toHaveLength(3));
  it("blank has 0", () => expect(blank().surfaces).toHaveLength(0));
  it("corners stored as fractions", () => {
    for (const s of threeFrames().surfaces) for (const c of s.corners) {
      expect(c.x).toBeGreaterThanOrEqual(0); expect(c.x).toBeLessThanOrEqual(1);
      expect(c.y).toBeGreaterThanOrEqual(0); expect(c.y).toBeLessThanOrEqual(1);
    }
  });
  it("addSurface adds the kind asked for, inside the stage", () => {
    const s = addSurface(blank(), "circle");
    expect(s.surfaces[0].kind).toBe("circle");
    expect(s.surfaces[0].corners.every((c) => c.x >= 0 && c.x <= 1)).toBe(true);
  });
});
