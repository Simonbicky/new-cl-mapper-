import { describe, expect, it } from "vitest";
import { autoFor, bestSide, biggestThatFits, fromProjector, rig, SPACES, type V3 } from "../src/modes/ghost/auto";

const sub = (a: V3, b: V3) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const crossP = (a: V3, b: V3) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
/** Mirror a point in the plane through three pane corners. */
function mirror(pt: V3, c: V3[]) {
  const n0 = crossP(sub(c[1], c[0]), sub(c[3], c[0])), L = Math.sqrt(dot(n0, n0));
  const n = { x: n0.x / L, y: n0.y / L, z: n0.z / L }, k = 2 * dot(sub(pt, c[0]), n);
  return { x: pt.x - k * n.x, y: pt.y - k * n.y, z: pt.z - k * n.z };
}
const near = (a: V3, list: V3[]) => list.some((b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-6);

describe("ghost auto set-up", () => {
  for (const s of SPACES) for (const device of ["phone", "projector"] as const) {
    if (s.id === "box" && device === "projector") continue;
    it(`${s.label} with ${device}: the source's reflection lands exactly on the ghost`, () => {
      const r = rig({ ...autoFor(s.id), device });
      for (const c of r.source.corners) expect(near(mirror(c, r.pane.corners), r.ghost.corners), JSON.stringify(c)).toBe(true);
    });
    it(`${s.label} with ${device}: the viewer and the source are on the same side of the pane`, () => {
      const r = rig({ ...autoFor(s.id), device });
      const c = r.pane.corners, n = crossP(sub(c[1], c[0]), sub(c[3], c[0]));
      const side = (p: V3) => Math.sign(dot(sub(p, c[0]), n));
      const mid = r.source.corners.reduce((a, p) => ({ x: a.x + p.x / 4, y: a.y + p.y / 4, z: a.z + p.z / 4 }), { x: 0, y: 0, z: 0 });
      expect(side(r.eye)).toBe(side(mid));
    });
  }
  it("default set-ups fit their space", () => {
    for (const s of SPACES) expect(rig(autoFor(s.id)).fits, s.id).toBe(true);
  });
  it("the projector set-up sizes the screen from the NEC's throw", () => {
    const r = rig(autoFor("room"));
    expect(r.projector!.throw).toBeCloseTo(r.source.w * 0.47);
    expect(r.ghost.h).toBeCloseTo(1.2);
  });
  it("switches to the side with room when one side hits a wall", () => {
    const a = { ...autoFor("room"), ghost: { x: 3.0, z: 3.4 }, viewer: { x: 3.0, z: 0.7 }, side: 1 as const };
    expect(rig(a).fits).toBe(false);
    expect(bestSide(a)).toBe(-1);
    expect(rig({ ...a, side: -1 }).fits).toBe(true);
  });
  it("finds the biggest ghost that fits", () => {
    const b = biggestThatFits(autoFor("room"))!;
    expect(b.size).toBeGreaterThan(1);
    expect(rig({ ...autoFor("room"), ...b }).fits).toBe(true);
    expect(rig({ ...autoFor("room"), ...b, size: b.size + 0.05 }).fits).toBe(false);
  });
  it("dragging the projector further away makes a bigger ghost on that side", () => {
    const a = autoFor("room");
    const near1 = fromProjector(a, { x: 3.0, z: 3 }), far1 = fromProjector(a, { x: 3.8, z: 3 });
    expect(far1.size).toBeGreaterThan(near1.size);
    expect(fromProjector(a, { x: 0.5, z: 3 }).side).toBe(-1);
    // and the rig then puts the projector about where it was dragged
    const r = rig(far1);
    expect(Math.abs(r.projector!.pos.x - 3.8)).toBeLessThan(0.05);
  });
  it("warns that a phone ghost in a room is small", () => {
    expect(rig({ ...autoFor("room"), device: "phone" }).warnings.join(" ")).toMatch(/tiny/);
  });
});
