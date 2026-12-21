import { describe, expect, it, vi } from "vitest";
// the painter module pulls in the live-camera feed, which makes a canvas when loaded
vi.hoisted(() => { (globalThis as any).document ??= { createElement: () => ({ getContext: () => null, setAttribute() {}, addEventListener() {} }) }; });
import { clipCss, insideShape, polys, SHAPES } from "../src/modes/frames/shapes";
import { applyLayout, LAYOUTS, surfaceContent } from "../src/modes/frames/layouts";
import { makeMask, maskImage, maskPx, moveMask, resizeMask } from "../src/modes/frames/masks";
import { makeSurface } from "../src/modes/frames/model";
import { EFFECTS, makeEffect } from "../src/modes/fx/effects";
import { paint } from "../src/modes/fx/paint";
import type { Quad } from "../src/store/session";

const box: Quad = [{ x: 0.2, y: 0.2 }, { x: 0.6, y: 0.2 }, { x: 0.6, y: 0.6 }, { x: 0.2, y: 0.6 }];

describe("shape library", () => {
  it("has at least 25 shapes, each filling its box", () => {
    expect(SHAPES.length).toBeGreaterThanOrEqual(25);
    for (const s of SHAPES) {
      const all = polys(s.id).flat();
      expect(all.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)), s.id).toBe(true);
      expect(Math.min(...all.map((p) => p.x))).toBeCloseTo(0, 5);
      expect(Math.max(...all.map((p) => p.x))).toBeCloseTo(1, 5);
      expect(Math.min(...all.map((p) => p.y))).toBeCloseTo(0, 5);
      expect(Math.max(...all.map((p) => p.y))).toBeCloseTo(1, 5);
      expect(polys(s.id).every((r) => r.length >= 3), s.id).toBe(true);
    }
  });
  it("ids are unique", () => expect(new Set(SHAPES.map((s) => s.id)).size).toBe(SHAPES.length));
  it("rings have a hole", () => {
    expect(insideShape("ring", { x: 0.5, y: 0.5 })).toBe(false);
    expect(insideShape("ring", { x: 0.5, y: 0.05 })).toBe(true);
    expect(clipCss("ring")).toMatch(/^polygon\(evenodd/);
  });
  it("hit tests simple shapes", () => {
    expect(insideShape("circle", { x: 0.5, y: 0.5 })).toBe(true);
    expect(insideShape("circle", { x: 0.02, y: 0.02 })).toBe(false);
    expect(insideShape("star", { x: 0.5, y: 0.55 })).toBe(true);
  });
  it("rectangles need no clip", () => { expect(clipCss("rect")).toBeUndefined(); expect(clipCss("frame")).toBeUndefined(); });
});

describe("multi-window frames", () => {
  it("every layout's windows sit inside the frame", () => {
    for (const l of LAYOUTS) for (const c of l.cells(0.05, 0.04)) {
      expect(c.x, l.id).toBeGreaterThanOrEqual(0); expect(c.y, l.id).toBeGreaterThanOrEqual(0);
      expect(c.x + c.w, l.id).toBeLessThanOrEqual(1.0001); expect(c.y + c.h, l.id).toBeLessThanOrEqual(1.0001);
      expect(c.w, l.id).toBeGreaterThan(0); expect(c.h, l.id).toBeGreaterThan(0);
    }
  });
  it("old saves read their media as content", () => {
    const s = { ...makeSurface("rect", box, "A"), mediaId: "m1" };
    expect(surfaceContent(s)).toMatchObject({ kind: "media", mediaId: "m1" });
  });
  it("splitting puts the old picture in window 1 and keeps pictures when the layout changes", () => {
    const s = { ...makeSurface("rect", box, "A"), mediaId: "m1" };
    const two = applyLayout(s, "2-across");
    expect(two.cells).toHaveLength(2);
    expect(two.cells![0].content.mediaId).toBe("m1");
    const withB = { ...two, cells: two.cells!.map((c, i) => (i === 1 ? { ...c, content: { kind: "colour" as const } } : c)) };
    const four = applyLayout(withB, "2x2");
    expect(four.cells).toHaveLength(4);
    expect(four.cells![1].content.kind).toBe("colour");
    const back = applyLayout(four, "single");
    expect(back.cells).toBeUndefined();
    expect(back.content?.mediaId).toBe("m1");
  });
  it("changing the mount keeps window shapes the user picked", () => {
    const s = applyLayout(makeSurface("rect", box, "A"), "2-across");
    const star = { ...s, cells: s.cells!.map((c) => ({ ...c, shape: "star" as const })) };
    expect(applyLayout(star, "2-across", 0.1, 0.02).cells!.every((c) => c.shape === "star")).toBe(true);
  });
});

describe("masks", () => {
  it("no masks, no mask image", () => expect(maskImage(makeSurface("rect", box, "A"), 200, 100)).toBeUndefined());
  it("masks and soft edges build an SVG mask", () => {
    const s = { ...makeSurface("circle", box, "A"), masks: [makeMask("star")] };
    const url = maskImage(s, 200, 100)!;
    expect(url).toMatch(/^url\("data:image\/svg\+xml/);
    expect(decodeURIComponent(url)).toContain("feGaussianBlur");
    expect(maskImage({ ...makeSurface("rect", box, "A"), soft: 0.05 }, 200, 100)).toBeDefined();
    expect(maskImage({ ...s, masks: [{ ...s.masks[0], on: false }] }, 200, 100)).toBeUndefined();
  });
  it("keep-only masks use an inner mask", () => {
    const s = { ...makeSurface("rect", box, "A"), masks: [{ ...makeMask("circle"), mode: "keep" as const }] };
    expect(decodeURIComponent(maskImage(s, 200, 100)!)).toContain('mask="url(#k)"');
  });
  it("resizing keeps the centre, moving shifts drawn points", () => {
    const m = resizeMask(makeMask("rect"), 0.5, 0.2);
    expect(m.x + m.w / 2).toBeCloseTo(0.5); expect(m.y + m.h / 2).toBeCloseTo(0.5);
    const free = makeMask("free", [{ x: 0.1, y: 0.1 }, { x: 0.3, y: 0.1 }, { x: 0.2, y: 0.4 }]);
    expect(free.w).toBeCloseTo(0.2);
    expect(moveMask(free, 0.1, 0).points![0].x).toBeCloseTo(0.2);
  });
  it("rotating a square mask 90° keeps its corners in place", () => {
    const m = { ...makeMask("rect"), rot: 90 };
    const pts = maskPx(m, 100, 100)[0];
    expect(Math.min(...pts.map((p) => p.x))).toBeCloseTo(35, 3);
  });
});

describe("effects library", () => {
  it("has a tip and a group for every effect, in at least 8 groups", () => {
    expect(EFFECTS.every((e) => e.tip.length > 5)).toBe(true);
    expect(new Set(EFFECTS.map((e) => e.group)).size).toBeGreaterThanOrEqual(8);
  });
  it("every effect paints without throwing", () => {
    const gradient = { addColorStop: () => undefined };
    const handler: ProxyHandler<object> = {
      get(_t, k) { return k === "measureText" ? () => ({ width: 50 }) : () => gradient; },
      set() { return true; },
    };
    const stub = new Proxy({}, handler) as unknown as CanvasRenderingContext2D;
    for (const e of EFFECTS) {
      if (e.id === "plasma" || e.id === "media") continue; // need a real canvas/document
      for (const beat of [0, 0.3, 1.7, 9.2]) expect(() => paint(stub, { points: box }, makeEffect(e.id), beat, 0, 300, 200, 0.5, []), e.id).not.toThrow();
    }
  });
});
