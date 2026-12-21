import { describe, expect, it } from "vitest";
import { ghostify, maskAlpha, LOOKS } from "../src/media/ghostify";

describe("live ghost", () => {
  it("background (mask 0) becomes pure black", () => {
    const px = new Uint8ClampedArray([200, 150, 100, 255]);
    ghostify(px, new Float32Array([0]), LOOKS.cold);
    expect([...px.slice(0, 3)]).toEqual([0, 0, 0]);
  });
  it("a person pixel stays visible and gets lifted", () => {
    const px = new Uint8ClampedArray([20, 20, 20, 255]); // dark clothing
    ghostify(px, new Float32Array([1]), LOOKS.cold);
    expect(px[0] + px[1] + px[2]).toBeGreaterThan(150);
  });
  it("cold look is bluer than red, sepia warmer", () => {
    const a = new Uint8ClampedArray([128, 128, 128, 255]), b = a.slice();
    ghostify(a, new Float32Array([1]), LOOKS.cold); ghostify(b, new Float32Array([1]), LOOKS.sepia);
    expect(a[2]).toBeGreaterThan(a[0]); expect(b[0]).toBeGreaterThan(b[2]);
  });
  it("mask edges fade smoothly instead of a hard cut", () => {
    expect(maskAlpha(0.2)).toBe(0); expect(maskAlpha(0.9)).toBe(1);
    const mid = maskAlpha(0.55); expect(mid).toBeGreaterThan(0); expect(mid).toBeLessThan(1);
  });
});

import { personBox, cropFor } from "../src/media/ghostify";
describe("auto-frame", () => {
  it("finds the person in the mask", () => {
    const W = 10, H = 10, m = new Float32Array(W * H);
    for (let y = 2; y <= 7; y++) for (let x = 4; x <= 5; x++) m[y * W + x] = 1;
    expect(personBox(m, W, H)).toEqual({ x: 4, y: 2, w: 2, h: 6 });
  });
  it("no person gives null", () => expect(personBox(new Float32Array(100), 10, 10)).toBeNull());
  it("crop keeps the asked shape, adds headroom and stays inside the picture", () => {
    const c = cropFor({ x: 130, y: 40, w: 30, h: 150 }, 288, 216, 2 / 3);
    expect(c.w / c.h).toBeCloseTo(2 / 3, 2);
    expect(c.h).toBeGreaterThan(150);
    expect(c.x).toBeGreaterThanOrEqual(0); expect(c.y).toBeGreaterThanOrEqual(0);
    expect(c.x + c.w).toBeLessThanOrEqual(288.001); expect(c.y + c.h).toBeLessThanOrEqual(216.001);
  });
});
