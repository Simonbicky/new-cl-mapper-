import { describe, expect, it, vi } from "vitest";
vi.hoisted(() => { (globalThis as any).document ??= { createElement: () => ({ getContext: () => null, setAttribute() {}, addEventListener() {} }) }; });
import { applyKeep, darkKeep } from "../src/media/blackBackground";

describe("black background", () => {
  it("near-black goes fully black, bright stays, with a soft ramp between", () => {
    expect(darkKeep(10, 10, 10, 30)).toBe(0);
    expect(darkKeep(200, 200, 200, 30)).toBe(1);
    const mid = darkKeep(40, 40, 40, 30);
    expect(mid).toBeGreaterThan(0); expect(mid).toBeLessThan(1);
  });
  it("blacks out colour, or makes it see-through", () => {
    const px = new Uint8ClampedArray([100, 150, 200, 255, 100, 150, 200, 255]);
    applyKeep(px, (i) => (i === 0 ? 0 : 1), false);
    expect([...px.slice(0, 4)]).toEqual([0, 0, 0, 255]);
    expect([...px.slice(4)]).toEqual([100, 150, 200, 255]);
    const px2 = new Uint8ClampedArray([100, 150, 200, 255]);
    applyKeep(px2, () => 0, true);
    expect([...px2]).toEqual([100, 150, 200, 0]);
  });
});
