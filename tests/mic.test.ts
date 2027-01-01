import { afterEach, describe, expect, it, vi } from "vitest";
import { micBands, micLevel, micOn, onMic, startMic, stopMic } from "../src/modes/fx/audio";

const track = { stop: vi.fn(), onended: null as null | (() => void) }, close = vi.fn(async () => {});
const ask = vi.fn(async () => ({ getTracks: () => [track] }));
vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: ask } });
vi.stubGlobal("AudioContext", class { createAnalyser() { return { getFloatTimeDomainData() {}, getByteFrequencyData() {} }; } createMediaStreamSource() { return { connect() {} }; } close = close; });
afterEach(() => { stopMic(); vi.clearAllMocks(); });

describe("mic", () => {
  it("turns off: releases the mic, and effects go back to full strength", async () => {
    const told = vi.fn(), off = onMic(told);
    expect(await startMic()).toBe(true); expect(micOn()).toBe(true); expect(told).toHaveBeenCalledTimes(1);
    stopMic();
    expect(micOn()).toBe(false); expect(track.stop).toHaveBeenCalled(); expect(close).toHaveBeenCalled(); expect(told).toHaveBeenCalledTimes(2);
    expect(micLevel()).toBe(1); expect(micBands(4)).toEqual([]); off();
  });
  it("can go on again after being off", async () => { await startMic(); stopMic(); expect(await startMic()).toBe(true); expect(ask).toHaveBeenCalledTimes(2); });
  it("two quick taps open one mic", async () => { await Promise.all([startMic(), startMic()]); expect(ask).toHaveBeenCalledTimes(1); });
  it("a refused mic stays off", async () => { ask.mockRejectedValueOnce(new Error("no")); expect(await startMic()).toBe(false); expect(micOn()).toBe(false); });
});
