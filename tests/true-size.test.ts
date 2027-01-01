import { describe, expect, it } from "vitest";
import { makeSurface, rect } from "../src/modes/frames/model";
import { realFrames, resizeReal, toTrueSize } from "../src/modes/frames/sizing";
import { wallFits, wallFromLines, type Wall } from "../src/modes/frames/wall";
import { boundsOf } from "../src/modes/frames/warp";

// how big a shape lands on the wall, in cm
const cm = (s: { corners: any }, w: Wall) => { const b = boundsOf(s.corners); return [(b.x1 - b.x0) * w.across, (b.y1 - b.y0) * w.down]; };

describe("true size on the wall", () => {
  it("the two measured lines give the whole picture's size", () => {
    const w = wallFromLines(96, 60, 393, 852);
    expect(w.across).toBeCloseTo(120); expect(w.down).toBeCloseTo(100);
  });
  it("a 6×4 in frame lands at 6×4 in, whatever the screen or projector shape", () => {
    for (const [W, H, across, down] of [[393, 852, 50, 108], [852, 393, 200, 92], [1440, 900, 160, 90]]) {
      const wall = { across, down, aspect: W / H };
      for (const s of realFrames({ w: 15.24, h: 10.16, arrange: "across", count: 2, gap: 5 }, W, H, [], wall)) {
        const [w, h] = cm(s, wall); expect(w).toBeCloseTo(15.24); expect(h).toBeCloseTo(10.16);
      }
    }
  });
  it("gaps are true size too", () => {
    const wall = { across: 200, down: 100, aspect: 2 };
    const [a, b] = realFrames({ w: 10, h: 15, arrange: "across", count: 2, gap: 5 }, 800, 400, [], wall).map((s) => boundsOf(s.corners));
    expect((b.x0 - a.x1) * 200).toBeCloseTo(5);
  });
  it("Set to size, and resizing frames added before measuring, land true", () => {
    const wall = { across: 150, down: 100, aspect: 1.5 }, s = makeSurface("rect", rect(0.1, 0.1, 0.8, 0.8), "a");
    expect(cm(resizeReal(s, 20, 30, 900, 600, wall), wall)[1]).toBeCloseTo(30);
    const t = toTrueSize({ ...s, real: { w: 20, h: 30 } }, wall); expect(cm(t, wall)[0]).toBeCloseTo(20); expect(cm(t, wall)[1]).toBeCloseTo(30);
    expect(boundsOf(t.corners).x0 + boundsOf(t.corners).x1).toBeCloseTo(1);
    expect(toTrueSize(s, wall)).toBe(s); expect(toTrueSize({ ...s, locked: true, real: { w: 1, h: 1 } }, wall).corners).toBe(s.corners);
  });
  it("turning the phone means measuring again", () => {
    const w = wallFromLines(96, 60, 393, 852);
    expect(wallFits(w, 393, 852)).toBe(true); expect(wallFits(w, 852, 393)).toBe(false);
  });
});
