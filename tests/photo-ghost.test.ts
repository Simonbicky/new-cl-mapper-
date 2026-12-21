import { describe, expect, it } from "vitest";
import { ghostTimeline, DURATION, pickMime } from "../src/media/photoGhostTimeline";

describe("photo ghost animation", () => {
  it("fades in from nothing and out to nothing, so it loops", () => {
    expect(ghostTimeline(0).alpha).toBe(0);
    expect(ghostTimeline(DURATION).alpha).toBeCloseTo(0, 2);
  });
  it("is fully there in the middle", () => expect(ghostTimeline(DURATION * 0.45).alpha).toBeGreaterThan(0.75));
  it("only dissolves near the end", () => {
    expect(ghostTimeline(DURATION * 0.5).dissolve).toBe(0);
    expect(ghostTimeline(DURATION * 0.92).dissolve).toBeGreaterThan(0.3);
  });
  it("floats gently, never far", () => {
    for (let t = 0; t <= DURATION; t += 0.1) expect(Math.abs(ghostTimeline(t).dy)).toBeLessThan(0.03);
  });
  it("picks the first recording format the browser supports", () => {
    expect(pickMime((m) => m.startsWith("video/webm"))).toBe("video/webm;codecs=vp9");
    expect(pickMime((m) => m === "video/mp4")).toBe("video/mp4");
    expect(pickMime(() => false)).toBeNull();
  });
});
