import { describe, expect, it } from "vitest";
import { autoFor, ghostContrast, liftBox, rig, seatAt, seatMap } from "../src/modes/ghost/auto";
import { cone, picture, readability } from "../src/three/optics";
import { person, seedOf } from "../src/three/people";

describe("3D views", () => {
  it("the NEC's picture size and brightness", () => {
    const p = picture(0.94);
    expect(p.w).toBeCloseTo(2); expect(p.h).toBeCloseTo(1.5); expect(p.lux).toBeCloseTo(2600 / 3);
    expect(picture(1.88).lux).toBeCloseTo(p.lux / 4); // twice as far, a quarter as bright
  });
  it("the light's cone holds the whole picture", () => { const c = cone(); expect(Math.hypot(c.u, c.v)).toBeLessThan(1); expect(c.u / c.v).toBeCloseTo(4 / 3); });
  it("says when a room is too bright", () => { expect(readability(900, 8).ok).toBe(true); expect(readability(300, 300).ok).toBe(false); });
  it("the viewer sees the whole ghost and none of the kit, wherever the set-up fits", () => {
    for (const space of ["room", "pub"] as const) for (const seated of [true, false]) for (const size of [0.8, 1.1]) for (const side of [1, -1] as const) {
      const r = rig({ ...autoFor(space), seated, size, side });
      expect([space, seated, size, side, seatAt(r, r.eye)]).toEqual([space, seated, size, side, "good"]);
    }
    const b = rig(autoFor("box")), up = liftBox(autoFor("box")); expect(up).toBeGreaterThan(0); expect(up).toBeLessThan(0.3); expect(seatAt(b, { ...b.eye, y: b.eye.y - up })).toBe("good");
  });
  it("from behind the glass there is no ghost", () => { const r = rig(autoFor("room")); expect(seatAt(r, { x: 0.3, y: 1.2, z: 4.4 })).not.toBe("good"); });
  it("the box's lip hides the phone without hiding the ghost", () => {
    const r = rig(autoFor("box")), zf = r.blocker!.corners[0].z, at = (p: { y: number; z: number }) => r.eye.y + ((p.y - r.eye.y) * (zf - r.eye.z)) / (p.z - r.eye.z);
    for (const c of r.source.corners) expect(at(c)).toBeLessThan(r.blocker!.h);
    for (const c of r.ghost.corners) expect(at(c)).toBeGreaterThan(r.blocker!.h);
  });
  it("maps the audience floor", () => { const m = seatMap(autoFor("pub")); expect(m.cells.length).toBe(m.nx * m.nz); expect(m.good).toBeGreaterThan(0.05); });
  it("a brighter room weakens the ghost", () => expect(ghostContrast(20, 300)).toBeLessThan(ghostContrast(20, 5)));
  it("people load, and the same item is always the same person", () => { const g = person(seedOf("abc")).geometry; g.computeBoundingBox(); expect(g.boundingBox!.max.y).toBeGreaterThan(1.7); expect(seedOf("abc")).toBe(seedOf("abc")); });
});
