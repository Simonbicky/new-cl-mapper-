import { describe, expect, it } from "vitest";
import { ardeeBox, ghostDistance, imageSize, NEC, paneFor, tiltWarning, MATERIALS } from "../src/modes/ghost/optics";

describe("optics", () => {
  it("NEC throw ratio gives a 1.213 m wide image at 0.57 m", () => {
    const s = imageSize(0.57);
    expect(s.w).toBeCloseTo(1.2128, 3);
    expect(s.h).toBeCloseTo(s.w * 0.75, 9);
    expect(NEC.throwRatio).toBe(0.47);
  });
  it("pane for the Ardee box fits the width and the 45° diagonal", () => {
    const p = paneFor({ w: 27, h: 21, d: 23 }, 45);
    expect(p.w).toBe(27);
    expect(p.h).toBeCloseTo(21 * Math.SQRT2, 1); // ≈ 29.7 cm, limited by the 21 cm height
  });
  it("shallower pane angle is limited by depth", () => {
    const p = paneFor({ w: 27, h: 40, d: 23 }, 30); // leans far back
    expect(p.h).toBeCloseTo(23 / Math.cos((30 * Math.PI) / 180), 1);
  });
  it("ghost appears as far behind the pane as the source is in front", () => expect(ghostDistance(0.4)).toBe(0.4));
  it("ardeeBox figure height between 8 and 10 cm", () => {
    const a = ardeeBox();
    expect(a.figureCm).toBeGreaterThanOrEqual(8);
    expect(a.figureCm).toBeLessThanOrEqual(10);
    expect(a.source).toBe("phone");
  });
  it("tilt warning when angle > 10", () => {
    expect(tiltWarning(12)).toBeTruthy();
    expect(tiltWarning(10)).toBeNull();
  });
  it("materials include the four the brief names", () => {
    expect(MATERIALS.map((m) => m.id)).toEqual(["acrylic", "glass", "pet", "teleprompter"]);
  });
});

import { reflect, ghostNits } from "../src/modes/ghost/optics";
describe("mirror maths", () => {
  it("a 45° pane turns a flat source upright", () => {
    // pane from front-top (0,10) down to back-bottom (10,0); phone point on the floor at (2,0)
    const g = reflect({ x: 2, y: 0 }, { x: 0, y: 10 }, { x: 10, y: 0 });
    expect(g.x).toBeCloseTo(10, 9); expect(g.y).toBeCloseTo(8, 9);
  });
  it("teleprompter glass gives a brighter ghost than acrylic", () => {
    const a = ardeeBox();
    expect(ghostNits({ ...a, pane: { ...a.pane, material: "teleprompter" } })).toBeGreaterThan(ghostNits(a));
  });
});

import { doubleImageMm } from "../src/modes/ghost/optics";
describe("materials research (Gemini, 20 Dec)", () => {
  it("3 mm acrylic splits the ghost by about 2.28 mm", () => expect(doubleImageMm("acrylic", 3)).toBeCloseTo(2.28, 2));
  it("4 mm float glass splits it by about 2.97 mm", () => expect(doubleImageMm("glass", 4)).toBeCloseTo(2.97, 2));
  it("PET film and teleprompter glass give no visible double image", () => {
    expect(doubleImageMm("pet", 0.125)).toBeLessThan(0.1);
    expect(doubleImageMm("teleprompter", 3)).toBe(0);
  });
  it("PET reflects more than plain acrylic", () => {
    const r = (id: string) => MATERIALS.find((m) => m.id === id)!.reflectance;
    expect(r("pet")).toBeGreaterThan(r("acrylic") * 2);
  });
});
