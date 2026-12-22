import { describe, expect, it } from "vitest";
import { align } from "../src/modes/frames/align";
import { makeSurface, rect } from "../src/modes/frames/model";
import { realFrames, resizeReal, toCm } from "../src/modes/frames/sizing";
import { boundsOf } from "../src/modes/frames/warp";

const mk = (id: string, x: number, y: number, w: number, h: number) => ({ ...makeSurface("rect", rect(x, y, w, h), id), id });
const three = () => [mk("a", 0.05, 0.1, 0.2, 0.2), mk("b", 0.3, 0.15, 0.1, 0.3), mk("c", 0.7, 0.4, 0.2, 0.1)];
const B = (s: { corners: any }) => boundsOf(s.corners);

describe("line up", () => {
  it("aligns edges and middles", () => {
    expect(align(three(), undefined, "left").every((s) => Math.abs(B(s).x0 - 0.05) < 1e-9)).toBe(true);
    expect(align(three(), undefined, "bottom").every((s) => Math.abs(B(s).y1 - 0.5) < 1e-9)).toBe(true);
    const m = align(three(), undefined, "middle").map((s) => (B(s).y0 + B(s).y1) / 2);
    expect(Math.max(...m) - Math.min(...m)).toBeLessThan(1e-9);
  });
  it("spaces with equal gaps, ends stay put", () => {
    const [a, b, c] = align(three(), undefined, "spread-x").map(B);
    expect(a.x0).toBeCloseTo(0.05); expect(c.x1).toBeCloseTo(0.9);
    expect(b.x0 - a.x1).toBeCloseTo(c.x0 - b.x1);
  });
  it("matches size to the chosen shape", () => {
    for (const s of align(three(), undefined, "same-size", "b").map(B)) { expect(s.x1 - s.x0).toBeCloseTo(0.1); expect(s.y1 - s.y0).toBeCloseTo(0.3); }
    const [a] = align(three(), undefined, "same-w", "b").map(B); expect(a.x1 - a.x0).toBeCloseTo(0.1); expect(a.y1 - a.y0).toBeCloseTo(0.2);
  });
  it("only touches picked shapes, and never a locked one", () => {
    const s = three(); const out = align(s, ["a", "b"], "top"); expect(out[2]).toBe(s[2]);
    const l = three(); l[2].locked = true; expect(align(l, undefined, "left")[2]).toBe(l[2]);
  });
});

describe("real frame sizes", () => {
  for (const [W, H] of [[393, 852], [1920, 1080], [1024, 768]]) for (const arrange of ["single", "across", "stacked"] as const) it(`6×4 ${arrange} on ${W}×${H} keeps 6:4`, () => {
    const f = realFrames({ w: toCm(6, "in"), h: toCm(4, "in"), arrange, count: 3, gap: 5 }, W, H);
    expect(f).toHaveLength(arrange === "single" ? 1 : 3);
    for (const b of f.map(B)) { expect(((b.x1 - b.x0) * W) / ((b.y1 - b.y0) * H)).toBeCloseTo(1.5, 6); expect(b.x0).toBeGreaterThan(0); expect(b.y1).toBeLessThan(1); }
    if (arrange === "across") expect((B(f[1]).x0 - B(f[0]).x1) / (B(f[0]).x1 - B(f[0]).x0)).toBeCloseTo(5 / 15.24, 6); // gap to scale
  });
  it("resizes an existing shape to true proportions about its middle", () => {
    const b = B(resizeReal(mk("a", 0.3, 0.3, 0.3, 0.3), 10.16, 15.24, 393, 852));
    expect(((b.x1 - b.x0) * 393) / ((b.y1 - b.y0) * 852)).toBeCloseTo(4 / 6, 6); expect((b.x0 + b.x1) / 2).toBeCloseTo(0.45);
  });
});
