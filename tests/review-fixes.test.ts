import { describe, expect, it, vi } from "vitest";
import { makeSaver, loadInitial } from "../src/store/saver";
import { playAll } from "../src/media/play";
import { clampFig } from "../src/modes/ghost/clamp";
import { ErrorBoundary } from "../src/shell/ErrorBoundary";

describe("review fixes", () => {
  it("flush saves the latest show straight away", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const s = makeSaver(save, 400, () => {});
    s.schedule({ n: 1 }); s.schedule({ n: 2 });
    s.flush();
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ n: 2 });
  });
  it("a failed save is reported, not silent", async () => {
    const onError = vi.fn();
    const s = makeSaver(() => Promise.reject(new Error("full")), 0, onError);
    s.schedule({}); s.flush();
    await new Promise((r) => setTimeout(r, 0));
    expect(onError).toHaveBeenCalled();
  });
  it("storage that fails on load falls back to a starter show", async () => {
    const seed = { id: "seed" };
    expect(await loadInitial(() => Promise.reject(new Error("idb")), () => seed, 50)).toEqual({ value: seed, failed: true });
    expect(await loadInitial(() => new Promise(() => {}), () => seed, 20)).toEqual({ value: seed, failed: true });
  });
  it("playAll restarts paused videos and survives refusals", () => {
    const ok = { paused: true, play: vi.fn().mockResolvedValue(undefined) };
    const refused = { paused: true, play: vi.fn().mockRejectedValue(new Error("NotAllowed")) };
    const running = { paused: false, play: vi.fn() };
    playAll([ok, refused, running]);
    expect(ok.play).toHaveBeenCalled(); expect(refused.play).toHaveBeenCalled(); expect(running.play).not.toHaveBeenCalled();
  });
  it("ghost figure can't be dragged off-screen", () => {
    expect(clampFig(-0.5, 1.7)).toEqual({ x: 0.05, y: 0.95 });
    expect(clampFig(0.4, 0.6)).toEqual({ x: 0.4, y: 0.6 });
  });
  it("error boundary turns a crash into a recoverable state", () => {
    expect(ErrorBoundary.getDerivedStateFromError(new Error("boom"))).toEqual({ error: true });
  });
});
