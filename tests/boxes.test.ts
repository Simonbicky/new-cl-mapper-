import { describe, expect, it, vi } from "vitest";
vi.hoisted(() => { (globalThis as any).document ??= { createElement: () => ({ getContext: () => null, setAttribute() {}, addEventListener() {}, style: {} }) }; });
import { addSolid, frontOf, lidOf, SOLIDS, third, type SolidId } from "../src/modes/frames/solids";
import { blank, copyOf, BOX_LOOKS, dressBox, duplicate, keepBox, makeSurface, rect } from "../src/modes/frames/model";
import { BOX_FX, lightOn, tracePart, type BoxFxId } from "../src/modes/fx/boxFx";
import { pupil, singing, sleepy } from "../src/modes/fx/googly";
import { applyCue, captureCue } from "../src/live/cues";
import { newSession } from "../src/store/session";
import { EFFECTS, makeEffect } from "../src/modes/fx/effects";
import { pacer, partner, shade, SHADERS } from "../src/modes/fx/shaderFx";
import { deskFits, pictureBox } from "../src/shell/useDesk";
import type { Quad } from "../src/store/session";

describe("3D boxes", () => {
  const f = addSolid(blank(), "box", 16 / 9), by = (n: string, l = f.surfaces) => l.find((s) => s.face === n)!;
  it("has three sides that meet", () => {
    expect(f.surfaces).toHaveLength(3); expect(new Set(f.surfaces.map((s) => s.box)).size).toBe(1);
    expect(by("left").corners[1]).toEqual(by("right").corners[0]); expect(by("top").corners[3]).toEqual(by("right").corners[0]);
    f.surfaces.forEach((s) => s.corners.forEach((c) => { expect(c.x).toBeGreaterThan(0); expect(c.x).toBeLessThan(1); expect(c.y).toBeGreaterThan(0); expect(c.y).toBeLessThan(1); }));
  });
  it("keeps shared corners joined when one is dragged, and leaves the rest", () => {
    const to = { x: 0.52, y: 0.6 }, now = keepBox(f.surfaces, f.surfaces.map((s) => (s.face === "left" ? { ...s, corners: s.corners.map((c, i) => (i === 1 ? to : c)) as Quad } : s)));
    expect(by("right", now).corners[0]).toEqual(to); expect(by("top", now).corners[3]).toEqual(to); expect(by("right", now).corners[2]).toEqual(by("right").corners[2]);
  });
  it("moves and resizes as one, without touching other shapes", () => {
    const other = makeSurface("rect", rect(0, 0, 0.1, 0.1), "x"), list = [...f.surfaces, other], c = by("top").corners[2];
    const now = keepBox(list, list.map((s) => (s.face === "left" ? { ...s, corners: s.corners.map((p) => ({ x: p.x + 0.1, y: p.y - 0.05 })) as Quad } : s)));
    expect(by("top", now).corners[2].x).toBeCloseTo(c.x + 0.1); expect(by("top", now).corners[2].y).toBeCloseTo(c.y - 0.05); expect(now[3]).toBe(other);
    expect(duplicate(by("left")).box).toBeUndefined();
  });
  it("one look dresses every side", () => { for (const l of BOX_LOOKS) dressBox(f.surfaces, f.surfaces[0].box!, l.effects).forEach((s) => expect(s.content!.effects!.length).toBeGreaterThan(0)); });
  it("light reaches each side in turn, and the outline draws on then off", () => {
    const at = (t: number) => (["left", "right"] as const).map((k) => lightOn(k, t)); expect(at(0)[1]).toBeGreaterThan(at(0)[0]); expect(at(8)[0]).toBeGreaterThan(at(8)[1]);
    expect(tracePart(0)).toEqual([0, 0]); expect(tracePart(4)).toEqual([0, 1]); expect(tracePart(7.99)[0]).toBeCloseTo(1, 2);
  });
  it("draws with no bad numbers", () => {
    for (const id of Object.keys(BOX_FX) as BoxFxId[]) for (const t of [0, 3.3, 7.9, 9999.5]) {
      const check = (v: unknown[]) => v.forEach((n) => { if (typeof n === "number" && !Number.isFinite(n)) throw new Error(`${id} ${t}`); });
      const ctx: any = new Proxy({ globalAlpha: 1, lineWidth: 1 } as any, { get: (o, k: string) => (k in o ? o[k] : (...a: unknown[]) => { check(a); return k.startsWith("create") ? { addColorStop: (...c: unknown[]) => { check(c); if (/NaN/.test(String(c[1]))) throw new Error(id); } } : undefined; }) });
      BOX_FX[id]({ ctx, b: { x: 0, y: 0, w: 300, h: 200 }, e: makeEffect(id), t, pts: rect(0, 0, 1, 1), W: 300, H: 200 });
    }
  });
});
describe("solid shapes", () => {
  const shift = (q: Quad, dx: number, dy: number) => q.map((p) => ({ x: p.x + dx, y: p.y + dy })) as Quad, fine = (l: { corners: Quad; mesh?: { pts: { x: number; y: number }[] } }[]) => l.forEach((s) => [...s.corners, ...(s.mesh?.pts ?? [])].forEach((p) => { expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true); }));
  it("each fits the picture, on a wide one and a tall one", () => {
    for (const a of [16 / 9, 0.5]) for (const o of SOLIDS) { const l = addSolid(blank(), o.id, a).surfaces; expect(l.length, o.id).toBeGreaterThan(0); fine(l); l.forEach((s) => (s.kind === "rtriangle" ? s.corners.filter((_, i) => i !== 1) : s.corners).forEach((p) => { expect(p.x, o.id).toBeGreaterThan(0); expect(p.x).toBeLessThan(1); expect(p.y, o.id).toBeGreaterThan(0); expect(p.y).toBeLessThan(1); })); }
  });
  it("moving any part moves all of it by the same amount", () => {
    for (const o of SOLIDS.filter((x) => x.id !== "cake")) { const l = addSolid(blank(), o.id, 16 / 9).surfaces; for (let k = 0; k < l.length; k++) { const now = keepBox(l, l.map((s, i) => (i === k ? { ...s, corners: shift(s.corners, 0.05, -0.03) } : s))); now.forEach((s, i) => s.corners.forEach((p, j) => { expect(p.x, `${o.id} ${k}`).toBeCloseTo(l[i].corners[j].x + 0.05, 4); expect(p.y).toBeCloseTo(l[i].corners[j].y - 0.03, 4); })); } }
  });
  it("a shared point takes every side that meets there, and triangles stay square to their corners", () => {
    const l = addSolid(blank(), "gem", 16 / 9).surfaces, mid = l[0].corners[2], to = { x: mid.x + 0.03, y: mid.y + 0.02 }, now = keepBox(l, l.map((s, i) => (i ? s : { ...s, corners: s.corners.map((p, j) => (j === 2 ? to : p)) as Quad })));
    expect(now.filter((s) => s.corners.some((p, i) => i !== 1 && p.x === to.x && p.y === to.y))).toHaveLength(4); now.forEach((s) => expect(s.corners[1]).toEqual(third(s.corners)[1]));
  });
  it("starts on the biggest side facing you", () => { const first = (id: SolidId) => frontOf(addSolid(blank(), id, 16 / 9).surfaces).name; expect(first("cylinder")).toMatch(/side$/); expect(first("cake")).toMatch(/side$/); expect(first("house")).toMatch(/wall|front$/); });
  it("a drum's top follows its side, and dragging the top changes only the curve", () => {
    const l = addSolid(blank(), "cylinder", 16 / 9).surfaces, [side, lid] = l, c = side.corners.map((p, i) => (i === 1 ? { x: p.x + 0.04, y: p.y - 0.02 } : p)) as Quad, now = keepBox(l, [{ ...side, corners: c }, lid]); expect(now[1].corners).toEqual(lidOf(c, side.deep!)); expect(now[0].mesh!.pts[8]).toEqual(c[1]);
    const deep = keepBox(l, [side, { ...lid, corners: lid.corners.map((p, i) => (i === 3 ? { ...p, y: p.y + 0.06 } : p)) as Quad }]); expect(deep[0].deep!).toBeGreaterThan(side.deep!); expect(deep[0].corners).toEqual(side.corners); expect(deep[1].corners).toEqual(lidOf(side.corners, deep[0].deep!));
  });
  it("copies the whole thing, as its own", () => { const l = addSolid(blank(), "house", 16 / 9).surfaces, { made, sel } = copyOf(l, l[2]); expect(made).toHaveLength(4); expect(new Set(made.map((s) => s.box)).size).toBe(1); expect(made[0].box).not.toBe(l[0].box); expect(sel.name).toBe(`${l[2].name} copy`); });
});
describe("googly eyes", () => {
  it("keep their pupils in, sing with the room, and nap only when the music has really stopped", () => {
    for (let i = 0; i < 400; i++) { const p = pupil(i / 7, i * 90, i % 2 ? 1 : -1, [{ age: (i % 9) / 3, v: 1, seed: i }]); expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(1.0001); }
    expect(singing(true, 0, 1)).toBe(0); expect(singing(true, 0.9, 1)).toBe(1); expect(singing(false, 1, 2.3)).toBeGreaterThan(0.2);
    sleepy(true, 0.5, 1e6); expect(sleepy(true, 0.01, 1e6 + 5000)).toBe(0); expect(sleepy(true, 0.01, 1e6 + 20000)).toBe(1); expect(sleepy(true, 0.5, 1e6 + 20100)).toBe(0); expect(sleepy(false, 0, 1e6 + 90000)).toBe(0);
  });
  it("come and go with cues", () => { const s = newSession(); s.frames.surfaces = [{ ...makeSurface("rect", rect(0, 0, 1, 1), "a"), googly: true }]; const on = captureCue(s, "on"); const off = { ...s, frames: { ...s.frames, surfaces: s.frames.surfaces.map((x) => ({ ...x, googly: undefined })) } }, none = captureCue(off, "off"); expect(applyCue(off, on).frames!.surfaces[0].googly).toBe(true); expect(applyCue(s, none).frames!.surfaces[0].googly).toBeUndefined(); });
});
describe("graphics-chip effects", () => {
  it("every one is in the menu, and without a graphics chip the drawn version is used", () => {
    const ids = EFFECTS.map((e) => e.id); SHADERS.forEach((s) => expect(ids).toContain(s)); expect(shade({} as any, "fire", { x: 0, y: 0, w: 9, h: 9 }, "#ff0000", 0, 1)).toBe(false);
  });
  it("gets lighter when frames are slow, and not because of a pause", () => {
    const p = pacer(); let t = 0, q = 1; for (let i = 0; i < 20; i++) q = p((t += 1000)); expect(q).toBe(1); for (let i = 0; i < 400; i++) q = p((t += 45)); expect(q).toBeCloseTo(0.4); const ok = pacer(); t = 0; for (let i = 0; i < 400; i++) q = ok((t += 16)); expect(q).toBe(1);
  });
  it("picks a second colour that is a real colour", () => { for (const c of [[1, 0, 0], [0, 1, 0.4], [1, 1, 1]] as [number, number, number][]) partner(c).forEach((v) => { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }); });
});
describe("laptop layout", () => {
  it("is for laptops, not phones", () => { expect(deskFits(1440, 820)).toBe(true); expect(deskFits(393, 852)).toBe(false); expect(deskFits(932, 430)).toBe(false); });
  it("keeps the picture's true shape, top right, clear of the controls", () => { for (const [w, h, a] of [[1440, 820, 16 / 9], [1100, 640, 4 / 3], [1920, 1000, 0.6]]) { const b = pictureBox(w, h, a); expect(b.width / b.height).toBeCloseTo(a); expect(b.left).toBeGreaterThanOrEqual(392); expect(b.left + b.width).toBeLessThanOrEqual(w); expect(b.top + b.height).toBeLessThan(h - 200); } });
});
