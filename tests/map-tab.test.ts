import { describe, expect, it } from "vitest";
import { MAIN_TABS, MORE_TABS, TAB_NAMES } from "../src/modes/order";
import { resolveBgScene, BG_SCENES } from "../src/modes/frames/background";
import { selToolsPos } from "../src/modes/frames/selTools";
import { withDefaults } from "../src/store/useSession";
import { newSession } from "../src/store/session";

describe("Map tab", () => {
  it("Map is the main tab; FX is gone; ghosts and 3D sit under In progress", () => {
    expect(TAB_NAMES.frames).toBe("Map");
    expect(MAIN_TABS).toEqual(["frames"]);
    expect([...MAIN_TABS, ...MORE_TABS]).not.toContain("fx");
    expect(MORE_TABS).toEqual(["ghost", "railway", "scene"]);
  });
  it("an old show left on the FX tab opens on Map", () => {
    expect(withDefaults({ ...newSession("frames"), mode: "fx" as never }).mode).toBe("frames");
  });
  it("3D background: 'mine' uses the Scene tab's build, presets use their own", () => {
    const s = newSession("frames");
    s.scene = { preset: "x", items: [{ id: "a", kind: "drums", x: 0, z: 0, rot: 0, scale: 1 }] };
    expect(resolveBgScene("mine", s, []).items).toHaveLength(1);
    expect(resolveBgScene("liveBand", s, []).items.length).toBeGreaterThan(3);
    expect(resolveBgScene("saved:Gig", s, [{ name: "Gig", scene: { preset: "p", items: [] } }]).items).toEqual([]);
    expect(BG_SCENES.map((b) => b.id)).toContain("mine");
  });
  it("delete bubble sits just above the shape, and stays on screen", () => {
    const top = selToolsPos([{ x: 0.4, y: 0.5 }, { x: 0.6, y: 0.5 }, { x: 0.6, y: 0.8 }, { x: 0.4, y: 0.8 }], 400, 800);
    expect(top.x).toBeCloseTo(200); expect(top.y).toBeLessThan(400);
    const clipped = selToolsPos([{ x: 0, y: 0 }, { x: 0.1, y: 0 }, { x: 0.1, y: 0.1 }, { x: 0, y: 0.1 }], 400, 800);
    expect(clipped.y).toBeGreaterThanOrEqual(24); expect(clipped.x).toBeGreaterThanOrEqual(50);
  });
});
