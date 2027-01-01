import { describe, expect, it } from "vitest";
import { blankSession, isBlank, newSession } from "../src/store/session";
import { withDefaults } from "../src/store/useSession";
import { addSurface } from "../src/modes/frames/model";

describe("new blank session", () => {
  it("starts empty, on the Map, with its own id and a dated name", () => {
    const a = blankSession(new Date(2027, 0, 1, 5, 3)), b = blankSession();
    expect(a.mode).toBe("frames"); expect(a.frames.surfaces).toEqual([]); expect(a.cues).toBeUndefined();
    expect(a.name).toMatch(/1 Jan.*05:03/); expect(a.id).not.toBe(b.id);
    expect(isBlank(a)).toBe(true); expect(isBlank(withDefaults(a))).toBe(true);
  });
  it("any real work counts as not blank, so it gets saved first", () => {
    const s = newSession();
    expect(isBlank({ ...s, frames: addSurface(s.frames, "rect") })).toBe(false);
    expect(isBlank({ ...s, scene: { ...s.scene, items: [{ id: "a", kind: "amp", x: 0, z: 0, rot: 0, scale: 1 }] } })).toBe(false);
    expect(isBlank({ ...s, output: { flipH: true, flipV: false, rotate: 0, brightness: 1 } })).toBe(false);
    expect(isBlank({ ...s, frames: { ...s.frames, bg: { kind: "photo", photoId: "x" } } })).toBe(false);
  });
});
