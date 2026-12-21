import { describe, expect, it, vi } from "vitest";
vi.hoisted(() => { (globalThis as any).document ??= { createElement: () => ({ getContext: () => null, setAttribute() {}, addEventListener() {} }) }; });
import { applyCue, captureCue, stepIdx } from "../src/live/cues";
import { mediaIdsIn } from "../src/store/exchange";
import { snapMove, snapPoint } from "../src/modes/frames/snapping";
import { makeMesh, meshCorners, meshPoint } from "../src/modes/frames/mesh";
import { threeFrames } from "../src/modes/frames/model";
import { newSession, type Quad } from "../src/store/session";

const show = () => ({ ...newSession("frames"), frames: threeFrames() });

describe("cues", () => {
  it("bring back what shapes show, but never move them", () => {
    const s = show();
    s.frames.surfaces[0] = { ...s.frames.surfaces[0], content: { kind: "colour", colour: { style: "solid", a: "#ff0000", b: "#000", angle: 0 } } };
    const cue = captureCue(s, "Red");
    // later: the shape is moved and shows something else
    const moved: Quad = [{ x: 0.1, y: 0.1 }, { x: 0.2, y: 0.1 }, { x: 0.2, y: 0.2 }, { x: 0.1, y: 0.2 }];
    const later = { ...s, mode: "ghost" as const, frames: { ...s.frames, surfaces: s.frames.surfaces.map((x, i) => (i === 0 ? { ...x, corners: moved, content: { kind: "none" as const } } : x)) } };
    const out = applyCue(later, cue);
    expect(out.mode).toBe("frames");
    expect(out.frames!.surfaces[0].content?.kind).toBe("colour");
    expect(out.frames!.surfaces[0].corners).toEqual(moved);
  });
  it("leave shapes added after the cue alone", () => {
    const s = show(), cue = captureCue(s, "A");
    const extra = { ...s.frames.surfaces[0], id: "new", content: { kind: "none" as const } };
    const out = applyCue({ ...s, frames: { ...s.frames, surfaces: [...s.frames.surfaces, extra] } }, cue);
    expect(out.frames!.surfaces.at(-1)!.content?.kind).toBe("none");
  });
  it("Go wraps round, Back stops at the first cue", () => {
    expect(stepIdx(undefined, 3, 1)).toBe(0);
    expect(stepIdx(2, 3, 1)).toBe(0);
    expect(stepIdx(0, 3, -1)).toBe(0);
    expect(stepIdx(1, 0, 1)).toBe(-1);
  });
});

describe("export", () => {
  it("finds every library item a show uses, wherever it is", () => {
    const s = show();
    s.frames.surfaces[0].mediaId = "a";
    s.ghost.mediaId = "b";
    s.fx.shapes = [{ id: "x", points: [], effects: [{ id: "media", color: "#fff", speed: 1, intensity: 1, mediaId: "c" }] }];
    expect(mediaIdsIn(s, new Set(["a", "b", "c", "unused"])).sort()).toEqual(["a", "b", "c"]);
  });
});

describe("snapping", () => {
  it("snaps a corner onto a nearby corner and the centre line", () => {
    const t = [{ x: 0.3, y: 0.3 }];
    expect(snapPoint({ x: 0.305, y: 0.302 }, t, 1000, 1000).p).toEqual({ x: 0.3, y: 0.3 });
    expect(snapPoint({ x: 0.506, y: 0.8 }, t, 1000, 1000).p.x).toBe(0.5);
    expect(snapPoint({ x: 0.7, y: 0.8 }, t, 1000, 1000).g).toEqual({ x: [], y: [] });
  });
  it("moves a whole shape by the smallest nudge", () => {
    const m = snapMove([{ x: 0.295, y: 0.6 }, { x: 0.7, y: 0.6 }], [{ x: 0.3, y: 0.1 }], 1000, 1000);
    expect(m.dx).toBeCloseTo(0.005);
  });
});

describe("mesh warp", () => {
  const corners: Quad = [{ x: 0.2, y: 0.2 }, { x: 0.6, y: 0.2 }, { x: 0.6, y: 0.7 }, { x: 0.2, y: 0.7 }];
  it("starts flat on the shape's corners", () => {
    const m = makeMesh(corners, 4);
    expect(m.pts).toHaveLength(16);
    expect(meshCorners(m)).toEqual(corners.map((c) => ({ x: expect.closeTo(c.x, 9), y: expect.closeTo(c.y, 9) })));
  });
  it("passes through every grid point and stays straight when flat", () => {
    const m = makeMesh(corners, 3);
    expect(meshPoint(m, 0.5, 0.5).x).toBeCloseTo(0.4);
    expect(meshPoint(m, 1, 1).y).toBeCloseTo(0.7);
    expect(meshPoint(m, 0.25, 0.5).x).toBeCloseTo(0.3);
  });
  it("bends smoothly when a middle point moves", () => {
    const m = makeMesh(corners, 3);
    m.pts[4] = { x: 0.4, y: 0.35 }; // pull the centre up
    expect(meshPoint(m, 0.5, 0.5).y).toBeCloseTo(0.35);
    const q = meshPoint(m, 0.5, 0.25).y; // between top edge and the moved centre
    expect(q).toBeGreaterThan(0.2); expect(q).toBeLessThan(0.35);
  });
});
