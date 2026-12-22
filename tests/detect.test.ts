import { describe, expect, it } from "vitest";
import { detectFrames, type Gray } from "../src/modes/frames/detect";
import { homography, apply } from "../src/modes/frames/homography";
import { UNIT } from "../src/modes/frames/warp";
import type { Quad } from "../src/store/session";

/** A wall with noise and shading, and frames (dark border, lighter picture) at the given corners. */
function wall(w: number, h: number, quads: Quad[], frame = 60): Gray {
  const d = new Float32Array(w * h); let n = 7;
  const hs = quads.map((q) => homography(q.map((p) => ({ x: p.x * w, y: p.y * h })) as Quad, UNIT)!);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    n = (n * 1103515245 + 12345) % 2147483648;
    let v = 170 + 25 * (x / w) + (n / 2147483648) * 14;
    for (const m of hs) { const p = apply(m, { x, y }); if (p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1) v = p.x > 0.1 && p.x < 0.9 && p.y > 0.1 && p.y < 0.9 ? 130 + 30 * Math.sin(p.x * 20) : frame; }
    d[y * w + x] = v;
  }
  return { d, w, h };
}
const near = (a: Quad, b: Quad, tol = 0.012) => a.forEach((p, i) => { expect(Math.abs(p.x - b[i].x)).toBeLessThan(tol); expect(Math.abs(p.y - b[i].y)).toBeLessThan(tol); });

describe("finding a frame in a photo", () => {
  const one: Quad = [{ x: 0.27, y: 0.25 }, { x: 0.72, y: 0.2 }, { x: 0.76, y: 0.7 }, { x: 0.24, y: 0.66 }];
  it("finds a frame seen at an angle", () => near(detectFrames(wall(600, 800, [one]))[0], one));
  const L: Quad = [{ x: 0.08, y: 0.3 }, { x: 0.3, y: 0.32 }, { x: 0.3, y: 0.62 }, { x: 0.08, y: 0.64 }], R: Quad = [{ x: 0.65, y: 0.32 }, { x: 0.9, y: 0.3 }, { x: 0.9, y: 0.64 }, { x: 0.65, y: 0.62 }];
  it("picks the frame you tap", () => { const p = wall(800, 600, [L, R]); near(detectFrames(p, { x: 0.19, y: 0.47 })[0], L); near(detectFrames(p, { x: 0.78, y: 0.47 })[0], R); });
  it("says nothing on a bare wall", () => expect(detectFrames(wall(500, 500, []))).toHaveLength(0));
});
