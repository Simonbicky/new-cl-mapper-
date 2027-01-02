import { describe, expect, it } from "vitest";
import { TABS } from "../src/modes/order";
import { selToolsPos } from "../src/modes/frames/selTools";
import { withDefaults } from "../src/store/useSession";
import { newSession } from "../src/store/session";

describe("Map tab", () => {
  it("there are two stages: Map and Ghost", () => expect(TABS).toEqual(["frames", "ghost"]));
  it("an old show left on the FX tab opens on Map", () => {
    expect(withDefaults({ ...newSession("frames"), mode: "fx" as never }).mode).toBe("frames");
  });
  it("old shows made with the 3D scene or Railway Walk still open, with their shapes and cues", () => {
    const n = newSession("frames"), cue = (mode: string) => ({ id: mode, name: mode, fade: 0, mode, frames: { surfaces: [], blackout: false }, fx: [] }) as never;
    const old = { ...n, mode: "railway", railway: { passengers: [1] }, scene: { items: [2] }, frames: { ...n.frames, surfaces: [{ id: "a" }], bg: { kind: "scene", scene: "ardee" } }, cues: [cue("scene"), cue("ghost")], scenes: [{ id: "s", name: "S", cues: [cue("railway")] }] } as never;
    const s = withDefaults(old);
    expect(s.mode).toBe("frames"); expect(s.frames.surfaces).toHaveLength(1); expect(s.frames.bg!.kind).toBe("none");
    expect(s.cues!.map((c) => c.mode)).toEqual(["frames", "ghost"]); expect(s.scenes![0].cues[0].mode).toBe("frames");
    expect((s as never as { railway: unknown }).railway).toEqual({ passengers: [1] }); // kept in the file, in case it is taken to the demo app
  });
  it("delete bubble sits just above the shape, and stays on screen", () => {
    const top = selToolsPos([{ x: 0.4, y: 0.5 }, { x: 0.6, y: 0.5 }, { x: 0.6, y: 0.8 }, { x: 0.4, y: 0.8 }], 400, 800);
    expect(top.x).toBeCloseTo(200); expect(top.y).toBeLessThan(400);
    const clipped = selToolsPos([{ x: 0, y: 0 }, { x: 0.1, y: 0 }, { x: 0.1, y: 0.1 }, { x: 0, y: 0.1 }], 400, 800);
    expect(clipped.y).toBeGreaterThanOrEqual(24); expect(clipped.x).toBeGreaterThanOrEqual(50);
    const high = [{ x: 0.5, y: 0.05 }, { x: 0.9, y: 0.05 }, { x: 0.9, y: 0.2 }, { x: 0.5, y: 0.2 }]; // right under Perform: the bin goes below the shape instead
    expect(selToolsPos(high, 800, 400, 62).y).toBeGreaterThan(0.2 * 400);
  });
});
