import { afterEach, describe, expect, it, vi } from "vitest";
const named = (n: string) => Object.assign(new Error(n), { name: n });
const mk = (id: string) => { const t = { stop: vi.fn(), onended: null, getSettings: () => ({ deviceId: id }) }; return { t, getTracks: () => [t], getVideoTracks: () => [t] }; };
const gum = vi.fn();
vi.stubGlobal("localStorage", { getItem: () => null, setItem: vi.fn() });
vi.stubGlobal("window", globalThis);
vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: gum, enumerateDevices: async () => [{ kind: "videoinput", deviceId: "a", label: "FaceTime HD" }, { kind: "audioinput", deviceId: "m", label: "Mic" }, { kind: "videoinput", deviceId: "b", label: "" }] } });
const { startWebcam, stopWebcam, webcam, holdCamera } = await import("../src/media/webcam");
afterEach(() => { stopWebcam(); gum.mockReset(); vi.useRealTimers(); });

describe("camera backdrop", () => {
  it("starts, lists cameras, and lets go when stopped", async () => {
    const s = mk("a"); gum.mockResolvedValue(s); await startWebcam();
    expect(webcam().status).toBe("on"); expect(webcam().cams.map((c) => c.name)).toEqual(["FaceTime HD", "Camera 2"]);
    stopWebcam(); expect(s.t.stop).toHaveBeenCalled(); expect(webcam().status).toBe("off");
  });
  it("a saved camera that's gone falls back to another", async () => {
    gum.mockRejectedValueOnce(named("OverconstrainedError")).mockResolvedValue(mk("a")); await startWebcam("gone"); expect(webcam()).toMatchObject({ status: "on", id: "a" });
  });
  it("says what to do when blocked", async () => { gum.mockRejectedValue(named("NotAllowedError")); await startWebcam(); expect(webcam().status).toBe("error"); expect(webcam().message).toMatch(/Allow it/); });
  it("switched off while still starting, the late camera is released", async () => {
    const s = mk("a"); let ok!: (v: unknown) => void; gum.mockReturnValue(new Promise((r) => { ok = r; })); const p = startWebcam(); stopWebcam(); ok(s); await p;
    expect(s.t.stop).toHaveBeenCalled(); expect(webcam().status).toBe("off");
  });
  it("stops shortly after nothing shows it", async () => {
    vi.useFakeTimers(); gum.mockResolvedValue(mk("a")); const off = holdCamera(); await startWebcam(); off(); expect(webcam().status).toBe("on"); vi.advanceTimersByTime(1600); expect(webcam().status).toBe("off");
  });
});
