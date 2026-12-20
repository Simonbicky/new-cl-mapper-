import { describe, expect, it } from "vitest";
import { effectAlpha, livebandPreset, tapTempo } from "../src/modes/fx/effects";
import type { Effect } from "../src/store/session";

const e = (id: Effect["id"], intensity = 1): Effect => ({ id, color: "#fff", speed: 1, intensity });

describe("tap tempo", () => {
  it("four taps 500 ms apart is 120 BPM", () => expect(tapTempo([0, 500, 1000, 1500])).toBe(120));
  it("one tap gives nothing", () => expect(tapTempo([0])).toBeNull());
  it("uses only the last four taps", () => expect(tapTempo([0, 2000, 2600, 3200, 3800])).toBe(100));
});

describe("effects", () => {
  it("strobe on then off within a beat", () => {
    expect(effectAlpha(e("strobe"), 0.0, 0)).toBe(1);
    expect(effectAlpha(e("strobe"), 0.5, 0)).toBe(0);
  });
  it("wash constant at intensity", () => {
    expect(effectAlpha(e("wash", 0.6), 0.13, 0)).toBeCloseTo(0.6);
    expect(effectAlpha(e("wash", 0.6), 3.7, 2)).toBeCloseTo(0.6);
  });
  it("chase offsets by index", () => {
    expect(effectAlpha(e("chase"), 0, 0)).toBe(1);
    expect(effectAlpha(e("chase"), 0, 1)).toBe(0);
    expect(effectAlpha(e("chase"), 1, 1)).toBe(1);
  });
  it("pulse peaks on the beat and stays in 0–1", () => {
    expect(effectAlpha(e("pulse"), 0, 0)).toBeCloseTo(1);
    for (let b = 0; b < 2; b += 0.1) { const a = effectAlpha(e("pulse"), b, 0); expect(a).toBeGreaterThanOrEqual(0); expect(a).toBeLessThanOrEqual(1); }
  });
  it("live band preset has shapes with effects", () => {
    const p = livebandPreset();
    expect(p.shapes.length).toBeGreaterThanOrEqual(3);
    expect(p.shapes.every((s) => s.effects.length > 0 && s.points.length >= 3)).toBe(true);
  });
});
