import { describe, expect, it } from "vitest";
import { clipOf, follow, gap, span } from "../src/media/clip";
import { spread } from "../src/modes/frames/SpreadButton";
import { makeSurface, rect } from "../src/modes/frames/model";
import { applyCue, captureCue } from "../src/live/cues";
import { newSession } from "../src/store/session";

describe("clip settings", () => {
  it("plays the part that was asked for, and never less than a moment", () => {
    expect(span({}, 10)).toEqual({ a: 0, z: 10, len: 10, whole: true });
    expect(span({ in: 2, out: 6 }, 10)).toEqual({ a: 2, z: 6, len: 4, whole: false });
    expect(span({ in: 99 }, 10).len).toBeCloseTo(0.2); expect(span({ in: 5, out: 1 }, 10).len).toBeCloseTo(0.2);
  });
  it("normal settings count as none", () => { expect(clipOf({})).toBeUndefined(); expect(clipOf({ speed: 1 })).toBeUndefined(); expect(clipOf({ late: 2 })).toEqual({ late: 2 }); });
  it("runs late, round the loop", () => {
    expect(follow(5, 2, 1, 0, 10)).toBe(3); expect(follow(1, 2, 1, 0, 10)).toBe(9);
    expect(follow(3, 1, 2, 2, 4)).toBe(5); // trimmed 2–6, double speed: a second late is two seconds of video
  });
  it("corrects by the short way round", () => { expect(gap(9.9, 0.1, 10)).toBeCloseTo(-0.2); expect(gap(0.1, 9.9, 10)).toBeCloseTo(0.2); });
  it("spreads shapes left to right and leaves others alone", () => {
    const mk = (id: string, x: number, mediaId: string) => ({ ...makeSurface("rect", rect(0, 0, 1, 1), "A"), id, corners: [{ x, y: 0 }, { x: x + 0.1, y: 0 }, { x: x + 0.1, y: 1 }, { x, y: 1 }] as any, content: { kind: "media" as const, mediaId } });
    const out = spread([mk("c", 0.8, "v"), mk("a", 0.1, "v"), mk("z", 0.3, "other"), mk("b", 0.5, "v")], { kind: "media", mediaId: "v", clip: { in: 1, out: 7, speed: 2 } }, 10);
    expect(out.map((s) => s.content?.clip?.late)).toEqual([2, undefined, undefined, 1]); expect(out[2].content?.clip).toBeUndefined(); expect(out[1].content?.clip).toEqual({ in: 1, out: 7, speed: 2 });
  });
  it("is remembered by cues", () => {
    const s = newSession(), sf = { ...makeSurface("rect", rect(0, 0, 1, 1), "A"), content: { kind: "media" as const, mediaId: "v", clip: { in: 2 } } }, a = { ...s, frames: { ...s.frames, surfaces: [sf] } }, cue = captureCue(a, "A");
    const b = { ...a, frames: { ...a.frames, surfaces: [{ ...sf, content: { kind: "media" as const, mediaId: "v" } }] } };
    expect(applyCue(b, cue).frames!.surfaces[0].content?.clip).toEqual({ in: 2 });
  });
});
