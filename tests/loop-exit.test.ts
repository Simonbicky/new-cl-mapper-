import { describe, expect, it, vi } from "vitest";
import { applyLoops, loopsFor, restartOnce, trackVideo, withLoop, withLoopAll } from "../src/media/loop";
import { playAll } from "../src/media/play";
import { libUrl, toItems } from "../src/media/library";
import { isDoubleTap } from "../src/shell/perform";
import { photoToStage } from "../src/modes/frames/CameraSnap";

class Vid { loop = true; over = false; paused = false; currentTime = 5; play = vi.fn(); get ended() { return this.over && !this.loop; } }
const vid = () => new Vid() as unknown as HTMLVideoElement & Vid;

describe("looping", () => {
  it("is on by default; one video can differ; the global switch then covers every video", () => {
    expect(loopsFor({}, "a")).toBe(true);
    const one = { ...withLoop({}, "a", false) };
    expect([loopsFor(one, "a"), loopsFor(one, "b")]).toEqual([false, true]);
    const on = { ...one, ...withLoopAll(true) }, off = { ...one, ...withLoopAll(false) };
    expect([loopsFor(on, "a"), loopsFor(off, "a"), loopsFor(off, "b")]).toEqual([true, false, false]);
  });
  it("reaches every video, and a finished one restarts when looping comes back", () => {
    const v = vid(), stop = trackVideo(v, "a");
    applyLoops({ loopAll: false }); expect(v.loop).toBe(false);
    v.over = true; applyLoops({ loopAll: true }); expect(v.loop).toBe(true); expect(v.play).toHaveBeenCalledTimes(1);
    stop(); applyLoops({});
  });
  it("Perform restarts play-once videos only", () => {
    const a = vid(), b = vid(); const off = [trackVideo(a, "a"), trackVideo(b, "b")];
    applyLoops({ loops: { a: false } }); restartOnce();
    expect(a.currentTime).toBe(0); expect(b.currentTime).toBe(5); off.forEach((f) => f()); applyLoops({});
  });
  it("a tap doesn't restart a video that finished and is holding its last frame", () => {
    const done = { paused: true, ended: true, play: vi.fn() }, stuck = { paused: true, ended: false, play: vi.fn() };
    playAll([done, stuck]); expect(done.play).not.toHaveBeenCalled(); expect(stuck.play).toHaveBeenCalled();
  });
});
it("double-tap: quick and in one place", () => {
  const a = { t: 0, x: 10, y: 10 };
  expect(isDoubleTap(a, { t: 250, x: 14, y: 12 })).toBe(true);
  expect(isDoubleTap(a, { t: 900, x: 10, y: 10 })).toBe(false);
  expect(isDoubleTap(a, { t: 200, x: 200, y: 10 })).toBe(false);
  expect(isDoubleTap(null, a)).toBe(false);
});
it("built-in clips are listed and addressed", () => {
  expect(toItems([{ file: "a b.mp4", name: "A" }, { file: "../x.mp4" }, 3])).toEqual([{ id: "lib:a b.mp4", name: "A", size: 0, kind: "video" }]);
  expect(libUrl("lib:a b.mp4")!.url).toMatch(/library\/a%20b\.mp4$/); expect(libUrl("abc")).toBeNull();
});
describe("photo to stage", () => {
  it("fits the photo without stretching it", () => {
    const m = photoToStage(400, 300, 400, 800)!; expect(m({ x: 0, y: 0 })).toEqual({ x: 0, y: 0.3125 }); expect(m({ x: 1, y: 1 })).toEqual({ x: 1, y: 0.6875 });
  });
  it("measures from the projector's lit picture, even seen at an angle", () => {
    const lit = [{ x: 0.1, y: 0.2 }, { x: 0.9, y: 0.1 }, { x: 0.8, y: 0.9 }, { x: 0.2, y: 0.8 }] as any, m = photoToStage(400, 300, 400, 800, lit)!;
    const p = m(lit[2]); expect(p.x).toBeCloseTo(1); expect(p.y).toBeCloseTo(1);
  });
});
