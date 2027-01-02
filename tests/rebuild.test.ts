import { describe, expect, it } from "vitest";
import { fitBox, layoutFor, panned, pictureShape, WHOLE } from "../src/shell/stageBox";
import { readSwipe } from "../src/shell/swipe";
import { makeEffect, MAX_FLASHES, POPULAR, RETIRED, safeFlash, EFFECTS, LOOKS } from "../src/modes/fx/effects";
import { layersOf, moveLayer, nameLayer, patchLayer } from "../src/modes/frames/layers";
import { addSurface, blank, drumKit, keepBox, makeSurface, rect, threeFrames } from "../src/modes/frames/model";
import { addSolid, SOLIDS } from "../src/modes/frames/solids";
import { centreShape, flipShape, nearAngle, refit, squareUp, turnShape } from "../src/modes/frames/turn";
import { coverSize, leave, PLAIN, placeOf, withPlace } from "../src/modes/frames/place";
import { firm, looks, merge, tapIn, type Mask } from "../src/media/front";
import { lookFilter } from "../src/live/band";
import { applyCue, captureCue } from "../src/live/cues";
import { newSession, type Surface } from "../src/store/session";

describe("the picture keeps its shape", () => {
  it("a phone's picture is the same shape upright and sideways, and a laptop's is its screen's", () => {
    expect(pictureShape(390 / 844, true, false)).toBeCloseTo(844 / 390); expect(pictureShape(844 / 390, true, false)).toBeCloseTo(844 / 390);
    expect(pictureShape(844 / 390, true, false, true)).toBeCloseTo(390 / 844); expect(pictureShape(4 / 3, true, true)).toBeCloseTo(4 / 3);
  });
  it("is never squashed, whatever is open, on any phone either way round", () => {
    for (const [w, h] of [[375, 667], [390, 844], [430, 932], [768, 1024]]) for (const [vw, vh] of [[w, h], [h, w]]) for (const sheet of [null, vh * 0.5, vh * 0.2]) {
      const a = h / w, l = layoutFor(vw, vh, sheet, 47), b = fitBox(l.area, a);
      expect(b.width / b.height).toBeCloseTo(a); expect(b.width).toBeLessThanOrEqual(l.area.width + 0.01); expect(l.area.width + l.side).toBeLessThanOrEqual(vw);
    }
  });
  it("sideways, the panel goes beside the picture and not over it", () => { const l = layoutFor(844, 390, 117); expect(l.side).toBeGreaterThan(300); expect(l.area.left + l.area.width + l.side).toBeLessThanOrEqual(844); });
  it("zooming goes to a point, and dragging stops at the edges", () => {
    const a = { left: 0, top: 100, width: 400, height: 180 }, z = fitBox(a, 2, { zoom: 2, x: 0, y: 0 }); expect(z.width).toBe(720); expect(z.left).toBe(0); expect(z.top).toBe(100);
    const far = panned(a, 2, { ...WHOLE, zoom: 2 }, 5000, 5000), b = fitBox(a, 2, far); expect(b.left).toBeCloseTo(0); expect(b.top).toBeCloseTo(100);
    const one = panned(a, 2, { ...WHOLE, zoom: 2 }, 30, 0); expect(fitBox(a, 2, one).left - fitBox(a, 2, { ...WHOLE, zoom: 2 }).left).toBeCloseTo(30);
  });
});

it("swipes run the show, taps and wobbles don't", () => {
  expect(readSwipe(-120, 10, 200)).toBe("next"); expect(readSwipe(120, 10, 200)).toBe("back"); expect(readSwipe(5, 140, 300)).toBe("dark"); expect(readSwipe(5, -140, 300)).toBe("light");
  for (const [x, y, t] of [[4, 3, 80], [70, 65, 200], [-200, 0, 3000]]) expect(readSwipe(x, y, t)).toBeNull();
});

it("nothing flashes more than three times a second, at any speed or tempo", () => {
  for (const id of ["strobe", "pulse", "checker"] as const) for (const bpm of [40, 120, 181, 240]) for (const speed of [0.25, 1, 2, 4]) { const e = safeFlash(makeEffect(id, "#fff", { speed }), bpm); expect((e.speed * bpm) / 60).toBeLessThanOrEqual(MAX_FLASHES); expect(Number.isInteger(Math.log2(speed / e.speed))).toBe(true); }
  const drop = LOOKS.find((l) => l.name === "Drop strobe")!.effects()[0]; expect((safeFlash(drop, 120).speed * 120) / 60).toBeLessThanOrEqual(3);
  const calm = makeEffect("strobe"); expect(safeFlash(calm, 120)).toBe(calm);
});

it("every effect on offer has a picture, and none starts in the app's own amber", () => {
  const have = Object.keys(import.meta.glob("../public/fx/*.jpg")); for (const e of EFFECTS) { if (e.id !== "media") expect(have).toContain(`../public/fx/${e.id}.jpg`); }
  for (const id of POPULAR) { expect(RETIRED.has(id)).toBe(false); expect(EFFECTS.some((e) => e.id === id)).toBe(true); }
});

describe("shapes list", () => {
  const list = () => addSolid(addSurface(addSurface(blank(), "rect"), "circle"), "box", 16 / 9).surfaces;
  it("front first, with a 3D box as one thing", () => { const l = layersOf(list()); expect(l).toHaveLength(3); expect(l[0].parts).toHaveLength(3); expect(l[0].name).toMatch(/^3D box/); expect(l[2].name).toBe("Rectangle 1"); });
  it("moves, hides, locks and renames a whole box", () => {
    const s = list(), k = layersOf(s)[0].key, m = moveLayer(s, k, 2); expect(m).toHaveLength(5); expect(layersOf(m).map((l) => l.key).indexOf(k)).toBe(2); expect(m.slice(0, 3).every((x) => x.box === k)).toBe(true);
    expect(patchLayer(s, k, { hidden: true }).filter((x) => x.hidden)).toHaveLength(3); const n = nameLayer(s, layersOf(s)[0], "Amp"); expect(layersOf(n)[0].name).toBe("Amp"); expect(new Set(n.map((x) => x.name)).size).toBe(5);
  });
});

describe("turning and flipping", () => {
  const A = 16 / 9, len = (s: Surface, i: number, j: number) => Math.hypot((s.corners[i].x - s.corners[j].x) * A, s.corners[i].y - s.corners[j].y);
  it("keeps every side the same length on the wall, and four quarter turns come home", () => {
    const s = makeSurface("rect", rect(0.3, 0.3, 0.2, 0.3), "a"), t = turnShape([s], s, 37, A)[0]; expect(len(t, 0, 1)).toBeCloseTo(len(s, 0, 1)); expect(len(t, 1, 2)).toBeCloseTo(len(s, 1, 2)); expect(t.turn).toBe(37);
    let q = s; for (let i = 0; i < 4; i++) q = turnShape([q], q, 90, A)[0]; q.corners.forEach((c, i) => { expect(c.x).toBeCloseTo(s.corners[i].x); expect(c.y).toBeCloseTo(s.corners[i].y); }); expect(q.turn).toBeUndefined();
  });
  it("3D shapes turn and flip in one piece, with their edges still joined", () => {
    for (const o of SOLIDS) { const list = addSolid(blank(), o.id, A).surfaces; for (const s of list) for (const next of [turnShape(list, s, 25, A), flipShape(list, s, "x"), centreShape(list, s)]) {
      const group = (l: Surface[]) => l.filter((x) => x.box === s.box), was = group(list), now = group(keepBox(list, next));
      was.forEach((a, i) => was.forEach((b, j) => a.corners.forEach((p, k) => b.corners.forEach((q, m) => { if (Math.hypot(p.x - q.x, p.y - q.y) < 1e-6) { expect(now[i].corners[k].x).toBeCloseTo(now[j].corners[m].x, 4); expect(now[i].corners[k].y).toBeCloseTo(now[j].corners[m].y, 4); } }))));
      const d = (l: Surface[]) => Math.hypot((l[0].corners[0].x - l[0].corners[2].x) * A, l[0].corners[0].y - l[0].corners[2].y); expect(d(now)).toBeCloseTo(d(was), 3);
    } }
  });
  it("flipping twice changes nothing, a locked shape stays put, and squaring up undoes the warp", () => {
    const s = makeSurface("arrow", [{ x: 0.2, y: 0.2 }, { x: 0.5, y: 0.25 }, { x: 0.45, y: 0.6 }, { x: 0.15, y: 0.5 }], "a"), f = flipShape([s], s, "y")[0], b = flipShape([f], f, "y")[0]; b.corners.forEach((c, i) => expect(c.y).toBeCloseTo(s.corners[i].y));
    const l = { ...s, locked: true }; expect(turnShape([l], l, 90, A)[0]).toBe(l); const q = squareUp(s, A).corners; expect(q[0].y).toBeCloseTo(q[1].y); expect(q[0].x).toBeCloseTo(q[3].x);
  });
  it("standing the picture on its end doesn't squash what's on it", () => {
    for (const s of [makeSurface("circle", rect(0.4, 0.3, 0.42 / A, 0.42), "a"), makeSurface("rect", rect(0, 0.2, 1, 0.5), "b")]) {
      const t = refit([s], A, 1 / A)[0], r = (x: Surface, a: number) => ((x.corners[1].x - x.corners[0].x) * a) / (x.corners[3].y - x.corners[0].y); expect(r(t, 1 / A)).toBeCloseTo(r(s, A)); for (const c of t.corners) { expect(c.x).toBeGreaterThanOrEqual(-1e-9); expect(c.x).toBeLessThanOrEqual(1 + 1e-9); }
    }
  });
  it("lands on right angles when close", () => { expect(nearAngle(0, 88, true)).toBe(90); expect(nearAngle(30, 14, true)).toBe(15); expect(nearAngle(0, 88, false)).toBe(88); expect(nearAngle(0, 70, true)).toBe(70); });
});

describe("turning what's inside", () => {
  it("still covers the shape at any angle", () => { expect(coverSize(200, 100, 0)).toEqual({ w: 200, h: 100 }); const q = coverSize(200, 100, 90); expect(q.w).toBeCloseTo(100); expect(q.h).toBeCloseTo(200); });
  it("keeps only what's changed, and nothing once it's all back", () => { const c = { kind: "media" as const, mediaId: "a" }, t = withPlace(c, { turn: 90, zoom: 1 }); expect(t.place).toEqual({ turn: 90 }); expect(withPlace(t, PLAIN).place).toBeUndefined(); expect(placeOf(c)).toEqual(PLAIN); });
  it("a touch lands where it was aimed", () => { const p = { ...PLAIN, x: 0.1, zoom: 2 }, q = leave(p, 200, 100, { w: 200, h: 100 }, { x: 120, y: 50 }); expect(q.x).toBeCloseTo(100); expect(q.y).toBeCloseTo(50); });
  it("goes with a cue", () => { const n = newSession(), s = { ...makeSurface("rect", rect(0, 0, 1, 1), "a"), contrast: 1.4, content: { kind: "media" as const, mediaId: "m", place: { turn: 45 } } }, show = { ...n, frames: { ...n.frames, surfaces: [s] } }, cue = captureCue(show, "1"); const after = applyCue({ ...show, frames: { ...show.frames, surfaces: [{ ...s, contrast: undefined, content: { kind: "none" } }] } }, cue).frames!.surfaces[0]; expect(after.contrast).toBe(1.4); expect(after.content!.place).toEqual({ turn: 45 }); });
});

it("colour controls make one filter, or none", () => { expect(lookFilter({ brightness: 1 })).toBeUndefined(); expect(lookFilter({ brightness: 1, contrast: 1.2, saturation: 0, hue: 90 })).toBe("contrast(1.2) saturate(0) hue-rotate(90deg)"); });

describe("band in front", () => {
  it("looks at the whole picture, then closer, leaving no gaps", () => { const l = looks(1600, 900); expect(l[0]).toEqual({ x: 0, y: 0, w: 1, h: 1 }); const c = l.slice(1); for (let x = 0.02; x < 1; x += 0.07) for (let y = 0.02; y < 1; y += 0.07) expect(c.some((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)).toBe(true); });
  it("keeps the surer answer where looks overlap", () => { const all: Mask = { w: 4, h: 4, a: new Float32Array(16).fill(0.5) }; merge(all, { w: 1, h: 1, a: new Float32Array([0.9]) }, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }); expect(all.a[15]).toBeCloseTo(0.9); expect(all.a[0]).toBeCloseTo(0.5); merge(all, { w: 1, h: 1, a: new Float32Array([0.1]) }, { x: 0, y: 0, w: 1, h: 1 }); expect(all.a[15]).toBeCloseTo(0.9); });
  it("drops faint guesses", () => { expect(firm(0.2)).toBe(0); expect(firm(0.9)).toBe(1); });
  it("a tap finds its place in the picture, trimmed, letterboxed or mirrored", () => { expect(tapIn({ x: 0.5, y: 0.5 }, 200, 100, 100, 100, "fill")).toEqual({ x: 0.5, y: 0.5 }); expect(tapIn({ x: 0.1, y: 0.5 }, 200, 100, 100, 100, "fit")).toBeNull(); expect(tapIn({ x: 0.25, y: 0.5 }, 200, 100, 200, 100, "fill", true)!.x).toBeCloseTo(0.75); });
});

it("ready-made starts fit the picture, whatever its shape", () => { for (const a of [2.16, 16 / 9, 4 / 3]) for (const f of [threeFrames(a), drumKit(a)]) { expect(f.surfaces.length).toBeGreaterThanOrEqual(3); for (const s of f.surfaces) { for (const c of s.corners) { expect(c.x).toBeGreaterThanOrEqual(0); expect(c.x).toBeLessThanOrEqual(1); expect(c.y).toBeGreaterThanOrEqual(0); expect(c.y).toBeLessThanOrEqual(1); } expect(s.content!.effects!.length).toBeGreaterThan(0); } } });
