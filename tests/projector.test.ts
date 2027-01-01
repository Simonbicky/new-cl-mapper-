import { afterEach, describe, expect, it, vi } from "vitest";
import { openedMessage } from "../src/live/projector";
import { micBands, micLevel, micOn, passSound } from "../src/modes/fx/audio";
afterEach(() => { passSound({ on: false, level: 1, bands: [] }); vi.useRealTimers(); });
describe("projector window", () => {
  it("says what to do next", () => { expect(openedMessage(true, true)).toMatch(/Click it once/); expect(openedMessage(false, false)).toMatch(/extend your display/); expect(openedMessage(undefined, false)).toMatch(/Drag/); });
  it("follows the sound passed from the editing window, and lets go if that stops", () => {
    vi.useFakeTimers(); passSound({ on: true, level: 0.3, bands: [0.5] }); expect(micOn()).toBe(true); expect(micLevel()).toBe(0.3); expect(micBands(1)).toEqual([0.5]);
    vi.advanceTimersByTime(1500); expect(micOn()).toBe(false); expect(micLevel()).toBe(1);
  });
});
