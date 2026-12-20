import { describe, expect, it } from "vitest";
import { snapFor } from "../src/shell/snap";

describe("snapFor", () => {
  it("drag near bottom hides", () => expect(snapFor(800, 0, 844)).toBe("hidden"));
  it("drag to middle-low peeks", () => expect(snapFor(600, 0, 844)).toBe("peek"));
  it("drag high opens full", () => expect(snapFor(200, 0, 844)).toBe("full"));
  it("fast downward flick drops one level", () => expect(snapFor(300, 1.5, 844)).toBe("peek"));
});
