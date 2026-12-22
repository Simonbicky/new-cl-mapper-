import { describe, expect, it } from "vitest";
import { liftFor, snapFor } from "../src/shell/snap";

describe("snapFor", () => {
  it("drag near bottom hides", () => expect(snapFor(800, 0, 844)).toBe("hidden"));
  it("drag to middle-low peeks", () => expect(snapFor(600, 0, 844)).toBe("peek"));
  it("drag high opens full", () => expect(snapFor(200, 0, 844)).toBe("full"));
  it("fast downward flick drops one level", () => expect(snapFor(200, 1.5, 844)).toBe("peek"));
});

describe("liftFor", () => {
  it("leaves the stage alone when the shape is already clear of the panel", () => expect(liftFor(80, 300, 426)).toBe(0));
  it("centres a hidden shape in the space above the panel", () => { const l = liftFor(500, 700, 426); expect([500 - l, 700 - l]).toEqual([131, 331]); });
  it("shows the top of a shape too tall to fit", () => expect(liftFor(100, 800, 426)).toBe(40));
  it("never pushes the stage down", () => expect(liftFor(20, 800, 426)).toBe(0));
});
