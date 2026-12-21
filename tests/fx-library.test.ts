import { describe, expect, it } from "vitest";
import { EFFECTS, LOOKS, effectAlpha, compositeFor, makeEffect } from "../src/modes/fx/effects";
import { rms, bandLevels } from "../src/modes/fx/audio";

describe("fx library", () => {
  it("sound-reactive effects follow the mic level", () => {
    const e = { ...makeEffect("wash"), intensity: 1, react: true };
    expect(effectAlpha(e, 0, 0, 0.3)).toBeCloseTo(0.3);
    expect(effectAlpha({ ...e, react: false }, 0, 0, 0.3)).toBeCloseTo(1);
  });
  it("blend modes map to canvas modes", () => {
    expect(compositeFor("add")).toBe("lighter");
    expect(compositeFor("multiply")).toBe("multiply");
    expect(compositeFor(undefined)).toBe("screen");
  });
  it("library has the live-visual staples", () => {
    const ids = EFFECTS.map((e) => e.id);
    for (const id of ["rainbow", "scanner", "fire", "glitch", "bars", "media"]) expect(ids).toContain(id);
  });
  it("every look uses real effects", () => {
    expect(LOOKS.length).toBeGreaterThanOrEqual(5);
    const ids = new Set(EFFECTS.map((e) => e.id));
    for (const l of LOOKS) for (const e of l.effects()) expect(ids.has(e.id)).toBe(true);
  });
  it("rms of silence is 0 and of full-scale square is 1", () => {
    expect(rms(new Float32Array(64))).toBe(0);
    expect(rms(Float32Array.from({ length: 64 }, (_, i) => (i % 2 ? 1 : -1)))).toBeCloseTo(1);
  });
  it("band levels split a spectrum into n bars in 0–1", () => {
    const spec = Uint8Array.from({ length: 64 }, (_, i) => (i < 32 ? 255 : 0));
    const b = bandLevels(spec, 4);
    expect(b).toHaveLength(4);
    expect(b[0]).toBeCloseTo(1); expect(b[3]).toBeCloseTo(0);
  });
});
