import { afterEach, describe, expect, it, vi } from "vitest";
const named = (n: string) => Object.assign(new Error(n), { name: n });
const mk = (id: string, facing?: string) => { const t = { stop: vi.fn(), onended: null, getSettings: () => ({ deviceId: id, facingMode: facing }) }; return { t, getTracks: () => [t], getVideoTracks: () => [t] }; };
const gum = vi.fn();
vi.stubGlobal("localStorage", { getItem: () => null, setItem: vi.fn() });
vi.stubGlobal("window", globalThis);
vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: gum, enumerateDevices: async () => [{ kind: "videoinput", deviceId: "a", label: "FaceTime HD" }, { kind: "audioinput", deviceId: "m", label: "Mic" }, { kind: "videoinput", deviceId: "b", label: "" }] } });
const { startWebcam, stopWebcam, webcam, holdCamera, pickCamera, setFacing, frontIn } = await import("../src/media/webcam");
afterEach(() => { stopWebcam(); gum.mockReset(); vi.useRealTimers(); });

describe("camera backdrop", () => {
  it("starts, lists cameras, and lets go when stopped", async () => {
    const s = mk("a"); gum.mockResolvedValue(s); await startWebcam();
    expect(webcam().status).toBe("on"); expect(webcam().cams.map((c) => c.name)).toEqual(["FaceTime HD", "Camera 2"]);
    stopWebcam(); expect(s.t.stop).toHaveBeenCalled(); expect(webcam().status).toBe("off");
  });
  it("a saved camera that's gone falls back to another", async () => {
    gum.mockRejectedValueOnce(named("OverconstrainedError")).mockResolvedValue(mk("a")); await pickCamera("gone"); expect(webcam()).toMatchObject({ status: "on", id: "a" });
  });
  it("a laptop uses its own webcam even when the browser offers a nearby iPhone first", async () => {
    const phone = mk("b"), own = mk("a"); gum.mockResolvedValueOnce(phone).mockResolvedValueOnce(own); await setFacing("user");
    expect(gum.mock.calls[1][0].video.deviceId).toEqual({ exact: "a" }); expect(phone.t.stop).toHaveBeenCalled(); expect(webcam().id).toBe("a");
  });
  it("front and back ask for that side", async () => {
    gum.mockResolvedValue(mk("f", "user")); await setFacing("user"); expect(gum.mock.calls.at(-1)![0].video.facingMode).toEqual({ ideal: "user" }); expect(gum).toHaveBeenCalledTimes(1);
    await setFacing("environment"); expect(gum.mock.calls.at(-1)![0].video.facingMode).toEqual({ ideal: "environment" });
  });
  it("knows a front camera by its name", () => {
    const n = (...a: string[]) => frontIn(a.map((name) => ({ id: name, name })))?.name;
    expect(n("Simon's iPhone Camera", "Simon's iPhone Desk View Camera", "FaceTime HD Camera (Built-in)")).toBe("FaceTime HD Camera (Built-in)"); expect(n("Back Camera", "Front Camera")).toBe("Front Camera"); expect(n("USB Cam")).toBeUndefined();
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
