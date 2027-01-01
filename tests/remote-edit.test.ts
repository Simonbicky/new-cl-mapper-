import { describe, expect, it, vi } from "vitest";
vi.hoisted(() => { (globalThis as any).document ??= { createElement: () => ({ getContext: () => null, setAttribute() {}, addEventListener() {}, style: {} }) }; });
import { safeEdits } from "../src/live/remote";
import { fitStage } from "../src/live/RemoteEditor";
import { newSession } from "../src/store/session";

describe("editing from the phone remote", () => {
  it("takes only the parts a remote may change, and ignores nonsense", () => {
    const s = newSession();
    expect(Object.keys(safeEdits({ ...s, cues: [1], name: "x" })).sort()).toEqual(["frames", "fx", "mode"]);
    expect(safeEdits({ frames: { surfaces: "no" }, fx: null, mode: "ghost" })).toEqual({}); expect(safeEdits(null)).toEqual({}); expect(safeEdits({ mode: "frames" })).toEqual({ mode: "frames" });
  });
  it("shows the wall's true shape, inside the free space", () => {
    for (const [a, w, h, b] of [[16 / 9, 393, 852, 700], [16 / 9, 852, 393, 311], [0.46, 393, 852, 426], [4 / 3, 1280, 800, 650]]) {
      const r = fitStage(a, w, h, b); expect(r.width / r.height).toBeCloseTo(a); expect(r.left).toBeGreaterThanOrEqual(0); expect(r.top + r.height).toBeLessThanOrEqual(b);
    }
  });
});
