import { beforeEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => { (globalThis as any).document ??= { createElement: () => ({ getContext: () => null, setAttribute() {}, addEventListener() {}, style: {} }) }; });
import { addHit, beatHits, breakLeft, clock, danceTime, dress, fillWords, groupPlace, kickFinder, liveHits, mediaInUse, names, setBand, steady } from "../src/live/band";
import { padNow, press } from "../src/live/pads";
import { safeEdits } from "../src/live/remote";
import { midiDo, teach } from "../src/live/midi";
import { glowStep } from "../src/media/dance";
import { makeEffect } from "../src/modes/fx/effects";
import { makeSurface, rect } from "../src/modes/frames/model";
import { dropTarget } from "../src/shell/useDrop";
import { existsSync } from "node:fs";
import { coloursOf, dances, soundBars } from "../src/modes/fx/bandLooks";
import { FONTS } from "../src/modes/fx/fonts";
import { roomOn, ROOMS } from "../src/live/sensory";
import { attachTo, MOODS, PALETTES, tuneLook, backdrops, CARDS, cardsOf, clipOnShape, pickedShape, editCard, endBreak, LOOKS, setBackdrops, showCard, showLook, startBreak, upNow } from "../src/live/night";
import { DESIGNS, layout, paintWords } from "../src/modes/fx/wordsFx";
import { applyCue, captureCue } from "../src/live/cues";
import { newSession } from "../src/store/session";
import { mediaIdsIn } from "../src/store/exchange";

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
  it("gives effects the couple's colours but not the words", () => {
    const b = { tint: true, c1: "#111111", c2: "#222222" };
    expect(dress(makeEffect("petals"), 0, b).color).toBe("#111111"); expect(dress(makeEffect("petals"), 1, b).color).toBe("#222222"); expect(dress(makeEffect("text", "#ffffff"), 0, b).color).toBe("#ffffff");
  });
  it("bursts on kicks it hears, on the tempo when it can't listen, and not at all in silence", () => {
    expect(liveHits(false, 1e9)).toBe(null); expect(liveHits(true, 1e9)).toEqual([]); expect(beatHits(4.25)[0].age).toBeCloseTo(0.25);
    addHit(0.8, 2e9); expect(liveHits(false, 2e9 + 500)![0]).toMatchObject({ age: 1, v: 0.8 });
  });
  it("counts kicks that come close together as one", () => { expect(steady([{ age: 2 }, { age: 1.8 }, { age: 1 }, { age: 0.9 }, { age: 0.1 }]).map((h) => h.age)).toEqual([2, 1, 0.1]); setBand({}, [], 1, 170); expect(danceTime(8)).toBe(4); setBand({}, [], 1, 120); expect(danceTime(8)).toBe(8); });
  it("finds kicks but not a held bass note", () => {
    const run = (f: (t: number) => number) => { const k = kickFinder(); let n = 0; for (let t = 0; t < 8000; t += 12) if (k(f(t), t)) n++; return n; };
    const kick = (t: number) => 0.3 * Math.exp(-(t % 500) / 60);
    expect(run(kick)).toBe(16); expect(run((t) => 0.05 + kick(t))).toBe(16);
    expect(run(() => 0.1)).toBeLessThanOrEqual(1); expect(run(() => 0.001)).toBe(0);
  });
  it("lets go of a pad left held by a remote that dropped out", () => {
    press("drop", true, 0); expect(padNow("drop", 11000)!.held).toBe(true); expect(padNow("drop", 12500)!.held).toBe(false); expect(padNow("drop", 20000)).toBe(null);
    press("kick", true, 0); expect(padNow("kick", 200)!.off).toBe(200); expect(padNow("kick", 1900)).toBe(null);
  });
  const go = (s: ReturnType<typeof newSession>, p: object) => ({ ...s, ...p });
  it("works from an empty show: any look makes its own backdrop", () => {
    for (const l of LOOKS) { const s = go(newSession(), showLook(newSession(), l.id)); expect(s.frames.surfaces).toHaveLength(1); expect(upNow(s).look).toBe(l.id); expect(upNow(s).card?.id).toBe(l.id === "names" ? "names" : undefined); }
    const s = go(newSession(), showCard(newSession(), CARDS[2])); expect(upNow(s).look).toBeTruthy(); expect(upNow(s).card?.id).toBe("cake");
  });
  it("plays on the shapes someone has already lined up, without moving them", () => {
    const n = newSession(), a = makeSurface("rect", rect(0, 0, 0.3, 0.9), "a"), b = makeSurface("circle", rect(0.5, 0, 0.3, 0.9), "b"); n.frames.surfaces = [a, b];
    const s = go(n, showLook(n, "party")); expect(s.frames.surfaces.map((x) => x.corners)).toEqual([a.corners, b.corners]); expect(s.frames.surfaces.every((x) => x.content?.effects?.[0].look === "party")).toBe(true);
  });
  it("lays out one to three backdrops and keeps what's showing", () => {
    for (const n of [1, 2, 3]) { const l = backdrops(n); expect(l).toHaveLength(n); expect(Math.max(...l.flatMap((s) => s.corners.map((c) => c.x)))).toBeLessThan(1); }
    let s = go(newSession(), showLook(newSession(), "disco")); s = go(s, showCard(s, CARDS[2])); s = go(s, setBackdrops(s, 3)); expect(s.frames.surfaces).toHaveLength(3); expect(upNow(s)).toMatchObject({ look: "disco", card: { id: "cake" } });
    const other = makeSurface("circle", rect(0, 0, 0.1, 0.1), "lamp"); other.content = { kind: "colour" }; s.frames.surfaces.push(other); s = go(s, setBackdrops(s, 2)); expect(s.frames.surfaces).toHaveLength(3); expect(s.frames.surfaces).toContain(other);
  });
  it("gives each backdrop its own part of one picture", () => {
    const l = backdrops(3); setBand(undefined, l, 16 / 9); const box = { x: 0, y: 0, w: 300, h: 500 }, [p, q, r] = l.map((s) => groupPlace(s.id, box)); expect(p.x).toBeCloseTo(0); expect(q.x).toBeLessThan(-300); expect(r.x + r.w).toBeCloseTo(300); expect([p.middle, q.middle, r.middle]).toEqual([false, true, false]); expect(p.of).toBe(3);
    expect(groupPlace("nobody", box)).toMatchObject({ ...box, of: 1, middle: true });
  });
  it("changes the wall as a card is edited, only while that card is up", () => {
    let s = go(newSession(), showCard(newSession(), CARDS[2])); s = go(s, editCard(s, { ...CARDS[2], words: "Cake time" })); expect(upNow(s).card?.words).toBe("Cake time"); expect(cardsOf(s.band).find((c) => c.id === "cake")?.words).toBe("Cake time");
    s = go(s, editCard(s, { ...CARDS[1], words: "Later" })); expect(upNow(s).card?.words).toBe("Cake time");
  });
  it("plays their own video across the backdrops, keeps it through a break and a new layout, and packs it with the show", () => {
    let s = go(newSession(), setBackdrops(newSession(), 2)); s = go(s, showLook(s, { id: "vid1", each: true })); expect(upNow(s)).toMatchObject({ clip: { id: "vid1", each: true } }); expect(upNow(s).look).toBeUndefined(); expect(upNow(s).card).toBeUndefined();
    s = go(s, showCard(s, CARDS[2])); s = go(s, setBackdrops(s, 3)); expect(upNow(s)).toMatchObject({ clip: { id: "vid1" }, card: { id: "cake" } }); s = go(s, startBreak(s, 15, 0)); expect(upNow(s).clip).toBeUndefined(); s = go(s, endBreak(s)); expect(upNow(s)).toMatchObject({ clip: { id: "vid1" }, card: { id: "cake" } });
    expect(mediaIdsIn(s, new Set(["vid1", "other"]))).toEqual(["vid1"]); setBand({}, s.frames.surfaces); expect(mediaInUse("vid1")).toBe(true); s = go(s, showLook(s, "party")); setBand({}, s.frames.surfaces); expect(mediaInUse("vid1")).toBe(false);
  });
  it("reaches shapes added later, and goes on just the picked one", () => {
    let s = go(newSession(), showLook(newSession(), "party")); const a = makeSurface("circle", rect(0, 0, 0.2, 0.2), "Circle 2"), lamp = makeSurface("rect", rect(0.5, 0, 0.2, 0.2), "lamp"); lamp.content = { kind: "colour" };
    s = { ...s, frames: { ...s.frames, surfaces: [...s.frames.surfaces, a, lamp] } }; const on = showLook(s, { id: "v" }).frames!.surfaces; expect(on.map((x) => x.content?.effects?.[0].mediaId)).toEqual(["v", "v", undefined]);
    s.frames.sel = s.frames.surfaces[0].id; expect(pickedShape(s)).toBeUndefined(); const more = go(go(s, showLook(s, "disco")), setBackdrops(go(s, showLook(s, "disco")), 3)); expect(more.frames.surfaces.map((x) => x.name).sort()).toEqual(["Backdrop 1", "Backdrop 2", "Backdrop 3", "Circle 2", "lamp"]); s.frames.sel = lamp.id; expect(pickedShape(s)?.name).toBe("lamp"); const one = clipOnShape(s, lamp, { id: "v" }).frames!.surfaces; expect(one[2].content).toMatchObject({ kind: "media", mediaId: "v", fit: "fill" }); expect(one[0]).toBe(s.frames.surfaces[0]);
  });
  it("has a picture and a place for every look", () => {
    for (const l of LOOKS) { expect(existsSync(`public/band/${l.id}.jpg`), l.id).toBe(true); expect(MOODS.some((m) => m.id === l.mood)).toBe(true); expect(typeof dances(l.id)).toBe("boolean"); }
    expect(new Set(LOOKS.map((l) => l.id)).size).toBe(LOOKS.length); expect(new Set(FONTS.map((f) => f.id)).size).toBe(FONTS.length);
  });
  it("recolours and slows a look without touching the words, and keeps that through a break", () => {
    let s = go(newSession(), showLook(newSession(), "tunnel")); s = go(s, showCard(s, CARDS[3])); s = go(s, tuneLook(s, { pal: "sea" })); s = go(s, tuneLook(s, { pace: 0.5 }));
    expect(upNow(s)).toMatchObject({ look: "tunnel", tune: { pal: "sea", pace: 0.5 }, card: { id: "birthday" } }); expect(coloursOf("tunnel", "sea")).toEqual(PALETTES.find((p) => p.id === "sea")!.c);
    s = go(s, startBreak(s, 15)); expect(upNow(s).look).toBe("fairy"); s = go(s, endBreak(s)); expect(upNow(s).tune).toEqual({ pal: "sea", pace: 0.5 });
    expect(upNow(go(s, showLook(s, "cubes"))).tune).toBeUndefined(); expect(tuneLook(newSession(), { pal: "sea" })).toEqual({});
  });
  it("drives the equaliser from the room, or the tempo when nothing is listening", () => {
    soundBars(0, 1e6, Array(8).fill(0)); const loud = soundBars(0.5, 1e6 + 5000, [1, 0, 0, 0, 0, 0, 0, 0]); expect(loud[0]).toBe(1); expect(loud[7]).toBeLessThan(0.4);
    const beat = soundBars(4, 2e6, []); let later = beat; for (let i = 1; i < 9; i++) later = soundBars(4 + i * 0.1, 2e6 + i * 50, []); expect(beat[0]).toBeGreaterThan(later[0]); for (const v of beat) { expect(v).toBeGreaterThan(0); expect(v).toBeLessThanOrEqual(1); }
  });
  it("changes every backdrop when a sensory scene comes on, and again for the next one", () => {
    let s = go(newSession(), setBackdrops(newSession(), 3)); const lamp = makeSurface("rect", rect(0, 0, 0.1, 0.1), "lamp"); lamp.content = { kind: "colour" }; s.frames.surfaces.push(lamp);
    for (const id of ["koi", "jelly"] as const) { s = go(s, roomOn(s, id, () => lamp)); const want = ROOMS.find((r) => r.id === id)!.effects()[0].id; expect(s.frames.surfaces.map((x) => x.content?.effects?.[0]?.id)).toEqual([want, want, want, undefined]); }
  });
  it("puts a saved or dropped file where it was meant to go", () => {
    const s = newSession(); expect(dropTarget(s)).toEqual({ name: "a new backdrop" });
    const a = makeSurface("rect", rect(0, 0, 0.2, 0.2), "A"), b = makeSurface("rect", rect(0.5, 0, 0.2, 0.2), "B"); s.frames.surfaces = [a]; expect(dropTarget(s)?.shape).toBe(a.id);
    s.frames.surfaces = [a, b]; expect(dropTarget(s)).toBeNull(); expect(dropTarget(s, b.id)?.name).toBe("B"); s.frames.sel = a.id; expect(dropTarget(s)?.name).toBe("A"); expect(dropTarget(s, b.id)?.name).toBe("B");
    const on = attachTo(s, "v", a.id)!.frames!; expect(on.surfaces[0].content).toMatchObject({ mediaId: "v", fit: "fill" }); expect(on.surfaces[1]).toBe(b); expect(attachTo(s, "v", "gone")).toBeNull();
    a.content = { kind: "media", mediaId: "old", fit: "fit" }; expect(attachTo(s, "v", a.id)!.frames!.surfaces[0].content).toMatchObject({ mediaId: "v", fit: "fit" });
  });
  it("brings back what was up after a break, and cues remember the look and the words", () => {
    let s = go(newSession(), showLook(newSession(), "rock")); s = go(s, showCard(s, CARDS[4])); const cue = captureCue(s, "Encore");
    s = go(s, startBreak(s, 20, 0)); expect(upNow(s).look).toBe("fairy"); expect(upNow(s).card?.words).toContain("{countdown}"); s = go(s, startBreak(s, 30, 0)); s = go(s, endBreak(s)); expect(upNow(s)).toMatchObject({ look: "rock", card: { id: "more" } }); expect(s.band?.breakEnd).toBeUndefined();
    s = go(s, showLook(s, "first")); s = go(s, applyCue(s, cue)); expect(upNow(s)).toMatchObject({ look: "rock", card: { id: "more" } });
  });
  it("fits words in every design, with the first line the biggest", () => {
    const ctx: any = new Proxy({ globalAlpha: 1, font: "10px x" } as any, { set: (o, k, v) => { o[k] = v; return true; }, get: (o, k: string) => k === "measureText" ? (t: string) => ({ width: t.length * 50, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 0 }) : k in o ? o[k] : (...a: unknown[]) => { a.forEach((n) => { if (typeof n === "number" && !Number.isFinite(n)) throw new Error(k); }); return { addColorStop() {} }; } });
    for (const d of DESIGNS) { const f = layout(ctx, "Aoife & Seán\n14 February 2027", d.id, 400, 300); expect(f.w).toBeLessThanOrEqual(401); expect(f.h).toBeLessThanOrEqual(301); expect(f.lines[0].size).toBeGreaterThan(f.lines.at(-1)!.size); for (const move of ["still", "beat", "scroll"] as const) for (const words of ["", "Hi", "One\nTwo\nThree\nFour", "{names}"]) paintWords(ctx, { x: 0, y: 0, w: 400, h: 300 }, { ...CARDS[0], design: d.id, move, words }, 3.2, 1.3, 0.5, "#f5b04c", "#ff9fb8"); }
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
