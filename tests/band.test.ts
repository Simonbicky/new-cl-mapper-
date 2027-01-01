import { beforeEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => { (globalThis as any).document ??= { createElement: () => ({ getContext: () => null, setAttribute() {}, addEventListener() {}, style: {} }) }; });
import { addHit, backdropOf, beatHits, breakLeft, clock, dress, energyLook, fillWords, kickFinder, liveHits, lookFilter, names, setBand, timeFor } from "../src/live/band";
import { padNow, press } from "../src/live/pads";
import { safeEdits } from "../src/live/remote";
import { midiDo, teach } from "../src/live/midi";
import { glowStep } from "../src/media/dance";
import { makeEffect } from "../src/modes/fx/effects";
import { makeSurface, rect } from "../src/modes/frames/model";
import { kitIn } from "../src/modes/frames/WarpSurface";
import { putOnBackdrop, BAND_LOOKS } from "../src/live/BandPanel";
import { newSession } from "../src/store/session";

beforeEach(() => setBand(undefined, []));
describe("wedding band", () => {
  it("fills in the couple wherever the words ask for them", () => {
    const b = { a: " Aoife ", b: "Seán", date: "14 February", breakEnd: 1000000 + 754000 };
    expect(fillWords("{names} · {Date}", b)).toBe("Aoife & Seán · 14 February");
    expect(fillWords("Back in {countdown}", b, 1000000)).toBe("Back in 12:34");
    expect(names({ a: "Aoife" })).toBe("Aoife"); expect(names({})).toBe("Your names"); expect(fillWords("VERTIGO", b)).toBe("VERTIGO");
  });
  it("counts the break down, waits at zero, and forgets an old one", () => {
    expect(breakLeft({}, 5)).toBe(null); expect(breakLeft({ breakEnd: 61000 }, 1000)).toBe(60); expect(breakLeft({ breakEnd: 61000 }, 90000)).toBe(0); expect(breakLeft({ breakEnd: 61000 }, 99999999)).toBe(null);
    expect(clock(65)).toBe("1:05");
  });
  it("leaves the show as made at the middle of the fader, and never jumps when it moves", () => {
    expect(energyLook(0.5)).toEqual({ rate: 1, bright: 1, sat: 1 }); expect(lookFilter(1)).toBeUndefined(); expect(lookFilter(1, 1)).toBe("brightness(1.2) saturate(1.5)");
    setBand({ energy: 1 }, []); const a = timeFor("plasma", 100), b = timeFor("plasma", 100.1); expect(b - a).toBeCloseTo(0.2);
    setBand({ energy: 0 }, []); const c = timeFor("plasma", 100.2); expect(c - b).toBeCloseTo(0.035); expect(timeFor("pulse", 100.2)).toBe(100.2);
  });
  it("gives effects the couple's colours but not the words", () => {
    const b = { tint: true, c1: "#111111", c2: "#222222" };
    expect(dress(makeEffect("petals"), 0, b).color).toBe("#111111"); expect(dress(makeEffect("petals"), 1, b).color).toBe("#222222"); expect(dress(makeEffect("text", "#ffffff"), 0, b).color).toBe("#ffffff");
  });
  it("bursts on kicks it hears, on the tempo when it can't listen, and not at all in silence", () => {
    expect(liveHits(false, 1e9)).toBe(null); expect(liveHits(true, 1e9)).toEqual([]); expect(beatHits(4.25)[0].age).toBeCloseTo(0.25);
    addHit(0.8, 2e9); expect(liveHits(false, 2e9 + 500)![0]).toMatchObject({ age: 1, v: 0.8 });
  });
  it("finds kicks but not a held bass note", () => {
    const run = (f: (t: number) => number) => { const k = kickFinder(); let n = 0; for (let t = 0; t < 8000; t += 12) if (k(f(t), t)) n++; return n; };
    const kick = (t: number) => 0.3 * Math.exp(-(t % 500) / 60);
    expect(run(kick)).toBe(16); expect(run((t) => 0.05 + kick(t))).toBe(16);
    expect(run(() => 0.1)).toBeLessThanOrEqual(1); expect(run(() => 0.001)).toBe(0);
  });
  it("lets go of a pad left held by a remote that dropped out", () => {
    press("drop", true, 0); expect(padNow("drop", 11000)!.held).toBe(true); expect(padNow("drop", 12500)!.held).toBe(false); expect(padNow("drop", 20000)).toBe(null);
    press("white", true, 0); press("white", false, 100); expect(padNow("white", 200)!.off).toBe(100); expect(padNow("white", 900)).toBe(null);
  });
  it("puts the burst behind the drummer, wherever the shape is", () => {
    const p = kitIn(makeSurface("rect", rect(0.2, 0.2, 0.6, 0.6), "x"), { x: 0.5, y: 0.8 })!; expect(p.x).toBeCloseTo(0.5); expect(p.y).toBeCloseTo(1);
  });
  it("shows a look on the biggest shape, or makes one", () => {
    const s = newSession(), made = putOnBackdrop(s, BAND_LOOKS.burst()); expect(made.change.frames!.surfaces).toHaveLength(1);
    const small = makeSurface("rect", rect(0, 0, 0.1, 0.1), "small"), big = makeSurface("rect", rect(0.2, 0, 0.7, 0.7), "big"); expect(backdropOf([small, big])).toBe(big);
    const r = putOnBackdrop({ ...s, frames: { ...s.frames, surfaces: [small, big] } }, BAND_LOOKS.names()); expect(r.name).toBe("big"); expect(r.change.frames!.surfaces[0]).toBe(small);
  });
  it("lights up movement, not the lights changing", () => {
    const w = 20, h = 10, n = w * h, bg = new Float32Array(n).fill(50), trail = new Float32Array(n), grey = new Float32Array(n).fill(120);
    glowStep(grey, bg.slice(), trail, w, h); expect(Math.max(...trail)).toBe(0);
    grey.fill(50); for (let y = 3; y < 7; y++) for (let x = 8; x < 12; x++) grey[y * w + x] = 160;
    glowStep(grey, bg, trail, w, h); expect(trail[5 * w + 10]).toBe(1); expect(trail[0]).toBe(0);
  });
  it("can be taught by MIDI, and a remote can't send nonsense", () => {
    const m = { type: "note" as const, ch: 10, num: 36, value: 100 }; expect(midiDo({ ...newSession(), midi: teach([], m, { act: "pad", id: "kick" }) }, m)).toEqual({ act: "pad", id: "kick" });
    expect(safeEdits({ band: "x" })).toEqual({}); expect(safeEdits({ band: { a: "x" } })).toEqual({ band: { a: "x" } });
  });
});
