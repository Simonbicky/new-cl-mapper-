import { describe, expect, it } from "vitest";
import { makeMesh } from "../src/modes/frames/mesh";
import { makeSurface, rect } from "../src/modes/frames/model";
import { scaleAll, scaleSurface } from "../src/modes/frames/sizing";
import { boundsOf } from "../src/modes/frames/warp";
const mk = (x: number, y: number, w: number, h: number) => makeSurface("rect", rect(x, y, w, h), "s");
const B = (s: { corners: any }) => boundsOf(s.corners), W = (s: any) => B(s).x1 - B(s).x0;

describe("resizing a whole shape", () => {
  it("scales about its middle and keeps a warp's form", () => {
    const s = { ...mk(0.2, 0.2, 0.4, 0.2), corners: [{ x: 0.2, y: 0.2 }, { x: 0.6, y: 0.25 }, { x: 0.55, y: 0.5 }, { x: 0.25, y: 0.4 }] as any };
    const t = scaleSurface(s, 0.5);
    expect(W(t)).toBeCloseTo(0.2); expect(B(t).x0 + B(t).x1).toBeCloseTo(0.8);
    expect((t.corners[1].y - t.corners[0].y) / W(t)).toBeCloseTo(0.05 / 0.4);
  });
  it("carries a mesh, and a pinch can move it too", () => {
    const s = mk(0.2, 0.2, 0.4, 0.4), m = { ...s, mesh: makeMesh(s.corners, 3) }, t = scaleSurface(m, 2, { x: 0.1, y: 0 });
    expect(t.mesh!.pts[0].x).toBeCloseTo(t.corners[0].x); expect((B(t).x0 + B(t).x1) / 2).toBeCloseTo(0.5);
  });
  it("can't vanish, explode or leave the stage, and locked shapes don't change", () => {
    const s = mk(0.4, 0.4, 0.2, 0.2);
    expect(W(scaleSurface(s, 0.0001))).toBeCloseTo(0.04); expect(W(scaleSurface(s, 1000))).toBeCloseTo(3);
    expect((B(scaleSurface(s, 1, { x: 9, y: 0 })).x0 + B(scaleSurface(s, 1, { x: 9, y: 0 })).x1) / 2).toBeCloseTo(1);
    const l = { ...s, locked: true }; expect(scaleSurface(l, 2)).toBe(l); expect(scaleAll([l], 2)[0]).toBe(l);
  });
  it("everything together keeps gaps in scale", () => {
    const [a, b] = scaleAll([mk(0.1, 0.4, 0.2, 0.2), mk(0.5, 0.4, 0.2, 0.2)], 0.5).map(B);
    expect(a.x1 - a.x0).toBeCloseTo(0.1); expect(b.x0 - a.x1).toBeCloseTo(0.1); expect(a.x0 + b.x1).toBeCloseTo(0.8);
  });
});
