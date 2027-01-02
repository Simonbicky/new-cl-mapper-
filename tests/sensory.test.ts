import { afterEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => { (globalThis as any).document ??= { createElement: () => ({ getContext: () => null, setAttribute() {}, addEventListener() {}, style: {} }) }; });
import { addTouch, calmFilter, FLASHY, gentle, holdTime, offered, paceRate, roomOn, ROOMS, safeComfort, setSensory, slowTime, touchesNow } from "../src/live/sensory";
import { lookFilter } from "../src/live/band";
import { paintTouch, touchGlow } from "../src/modes/fx/calmFx";
import { EFFECTS, makeEffect } from "../src/modes/fx/effects";
import { intoShape } from "../src/modes/frames/WarpSurface";
import { makeSurface, rect } from "../src/modes/frames/model";
import { handsNow, humNow, MOST, resetPlay, setHand, setHum, stepPlay } from "../src/live/play";
import { noteAt, playNote } from "../src/live/notes";
import { humFrom } from "../src/live/Play";
import { LIVING, paintLiving } from "../src/modes/fx/livingFx";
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
    expect(lookFilter({ brightness: 1.5 }, { on: true, bright: 1 })).toContain("brightness(1)"); expect(lookFilter({ brightness: 1.5 }, { on: false })).toContain("1.5");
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
  it("gathers and lets go of light slowly, and never darts about", () => {
    resetPlay(); let now = 5e6; const go = (ms: number) => { for (let i = 0; i < ms; i += 16) stepPlay((now += 16)); };
    setHand("a", 0.2, 0.2, true, now); go(100); expect(handsNow()[0].s).toBeLessThan(0.15); go(700); expect(handsNow()[0].s).toBeGreaterThan(0.95);
    setHand("a", 0.9, 0.9, true, now); go(50); expect(handsNow()).toHaveLength(2); expect(handsNow()[0].x).toBeCloseTo(0.2, 1); // the old light stays put and fades
    go(2000); expect(handsNow().length).toBeLessThanOrEqual(2); go(4000); expect(handsNow()).toHaveLength(0); // a device that went away lets go by itself
    for (let i = 0; i < 60; i++) { setHand("b", (i * 0.37) % 1, (i * 0.61) % 1, true, now); go(60); } expect(handsNow().length).toBeLessThanOrEqual(MOST);
    setHand("c", NaN, 0, true, now); setHum(Infinity, now); setHum(1, now); go(100); expect(humNow()).toBeLessThan(0.1); resetPlay();
  });
  it("hears a hum and not a quiet room, and notes always fit together", () => { expect(humFrom(0.03)).toBe(0); expect(humFrom(0.4)).toBeGreaterThan(0.8); expect(noteAt(-4).n).toBe(0); expect(noteAt(9).n).toBe(10); expect(noteAt(1).hz / noteAt(0).hz).toBeCloseTo(4); expect(playNote("x", 0.5, 0)).toBe(false); });
  it("paints every living scene on any shape, with hands or none", () => {
    const ctx: any = new Proxy({ globalAlpha: 1 } as any, { set: (o, k, v) => { o[k] = v; return true; }, get: (o, k: string) => (k in o ? o[k] : (...a: unknown[]) => { a.forEach((n) => { if (typeof n === "number" && !Number.isFinite(n)) throw new Error(k); }); return { addColorStop() {} }; }) });
    for (const id of LIVING) for (const [w, h] of [[300, 200], [60, 400], [900, 100]]) for (let i = 0; i < 60; i++) paintLiving(ctx, id, { x: 5, y: 5, w, h }, "#ff8844", i * 0.1, i > 20 ? [{ x: 0.5, y: 0.4, s: 1 }] : [], 0.5, 9e6 + i * 100);
  });
});
