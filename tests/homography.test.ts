import { describe, expect, it } from "vitest";
import { apply, homography } from "../src/modes/frames/homography";
import type { Quad } from "../src/store/session";

const unit: Quad = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
const skew: Quad = [{ x: 10, y: 20 }, { x: 300, y: 5 }, { x: 320, y: 400 }, { x: 0, y: 380 }];

describe("homography", () => {
  it("identity maps corners", () => {
    const h = homography(unit, unit)!;
    const p = apply(h, { x: 0.5, y: 0.5 });
    expect(p.x).toBeCloseTo(0.5, 9); expect(p.y).toBeCloseTo(0.5, 9);
  });
  it("maps each corner", () => {
    const h = homography(unit, skew)!;
    unit.forEach((c, i) => {
      const p = apply(h, c);
      expect(p.x).toBeCloseTo(skew[i].x, 9); expect(p.y).toBeCloseTo(skew[i].y, 9);
    });
  });
  it("degenerate quad returns null", () => {
    const flat: Quad = [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }, { x: 0, y: 1 }];
    expect(homography(unit, flat)).toBeNull();
  });
});
