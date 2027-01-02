import { afterEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => { (globalThis as any).document ??= { createElement: () => ({ getContext: () => null, setAttribute() {}, addEventListener() {}, style: {} }) }; });
import { addTouch, calmFilter, FLASHY, gentle, holdTime, offered, paceRate, roomOn, ROOMS, safeComfort, setSensory, slowTime, touchesNow } from "../src/live/sensory";
import { lookFilter } from "../src/live/band";
import { paintTouch, touchGlow } from "../src/modes/fx/calmFx";
import { EFFECTS, makeEffect } from "../src/modes/fx/effects";
import { intoShape } from "../src/modes/frames/WarpSurface";
import { makeSurface, rect } from "../src/modes/frames/model";
import { safeEdits } from "../src/live/remote";
import { newSession } from "../src/store/session";

afterEach(() => { setSensory(undefined); holdTime(null); });
const blank = () => makeSurface("rect", rect(0, 0, 1, 1), "wall");
describe("sensory space", () => {
  it("takes the flash out of every flashing effect, and leaves them alone when it's off", () => {
    for (const id of FLASHY) expect(gentle(makeEffect(id)).id).toBe(id);
    setSensory({ on: true });
    for (const e of EFFECTS) { const g = gentle(makeEffect(e.id, "#123456", { react: true, speed: 4 })); expect(FLASHY.has(g.id)).toBe(false); expect(g.react).toBe(false); expect(g.speed).toBeLessThanOrEqual(1); expect(g.color).toBe("#123456"); }
    expect(gentle(makeEffect("text", "#ffffff", { move: "flicker" })).move).toBe("still");
  });
  it("never goes brighter than the picture, and never fully dark by the slider", () => {
    expect(calmFilter(1, { bright: 1, colour: 0 })).toBe("brightness(1) saturate(0)"); expect(calmFilter(1, { bright: 0 })).toContain("brightness(0.15)"); expect(calmFilter(3, { bright: 1 })).toContain("brightness(1)");
    expect(lookFilter(1, 1, { on: true, bright: 1 })).not.toContain("1.2"); expect(lookFilter(1, 1, { on: false })).toContain("1.2");
  });
  it("can be completely still, keeps breathing at its own pace, and never jumps", () => {
    expect(paceRate(0)).toBe(0); expect(paceRate(0.5)).toBe(1);
    setSensory({ on: true, pace: 0 }); const a = slowTime("jelly", 1000), b0 = slowTime("breath", 1000), a2 = slowTime("jelly", 1400), b = slowTime("breath", 1400); expect(a2).toBeCloseTo(a); expect(b - b0).toBeCloseTo(0.4);
    setSensory({ on: true, pace: 1 }); expect(slowTime("jelly", 1410) - a2).toBeLessThan(0.05);
  });
  it("puts a room on the biggest shape or makes one, and ends a blackout", () => {
    for (const r of ROOMS) { const s = newSession(); s.frames.blackout = true; const p = roomOn(s, r.id, blank); expect(p.frames!.surfaces).toHaveLength(1); expect(p.frames!.blackout).toBe(false); expect(p.sensory).toMatchObject({ on: true, room: r.id, quiet: false }); }
    const s = newSession(), small = makeSurface("rect", rect(0, 0, 0.1, 0.1), "s"), big = makeSurface("rect", rect(0.2, 0, 0.8, 0.8), "b"); s.frames.surfaces = [small, big]; s.frames.sel = small.id;
    expect(roomOn(s, "jelly", blank).frames!.surfaces[0]).toBe(small);
  });
  it("offers only what was chosen, and everything when nothing was", () => { expect(offered({ choices: ["jelly", "junk"] }).map((r) => r.id)).toEqual(["jelly"]); expect(offered({ choices: [] })).toHaveLength(ROOMS.length); });
  it("only takes sensible settings from a controller", () => { expect(safeComfort({ bright: 9, pace: NaN, colour: 0.2, on: false, quiet: true })).toEqual({ bright: 1, colour: 0.2 }); expect(safeComfort(null)).toEqual({}); expect(safeEdits({ sensory: "x" })).toEqual({}); });
  it("a touch comes up gently, lasts, and goes", () => {
    expect(touchGlow(0)).toBe(0); expect(touchGlow(100)).toBeLessThan(0.15); expect(touchGlow(700)).toBe(1); expect(touchGlow(6000)).toBe(0);
    addTouch(0.5, 0.5, 1e6); addTouch(0.5, 0.505, 1e6 + 50); expect(touchesNow(1e6 + 60)).toHaveLength(1); addTouch(NaN, 1, 1e6 + 70); addTouch(0.9, 0.5, 1e6 + 80); expect(touchesNow(1e6 + 90)).toHaveLength(2); expect(touchesNow(1e6 + 9000)).toHaveLength(0);
    for (let i = 0; i < 300; i++) addTouch((i % 50) / 50, 0.1, 2e6 + i); expect(touchesNow(2e6 + 300).length).toBeLessThanOrEqual(70);
    const ctx: any = new Proxy({ globalAlpha: 1 } as any, { get: (o, k: string) => (k in o ? o[k] : (...a: unknown[]) => { a.forEach((n) => { if (typeof n === "number" && !Number.isFinite(n)) throw new Error(k); }); return { addColorStop() {} }; }) });
    paintTouch(ctx, { x: 0, y: 0, w: 300, h: 200 }, "#5ec8ff", 3, 2e6 + 310);
  });
  it("lands in the right place on a shape that isn't the whole picture", () => { const p = intoShape(makeSurface("rect", rect(0.5, 0, 0.5, 0.5), "x"))({ x: 0.75, y: 0.25 })!; expect(p.x).toBeCloseTo(0.5); expect(p.y).toBeCloseTo(0.5); });
});
