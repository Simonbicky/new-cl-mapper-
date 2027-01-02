import { describe, expect, it, vi } from "vitest";
import { EFFECTS, makeEffect, RETIRED } from "../src/modes/fx/effects";
import { MORE, tint, type MoreId } from "../src/modes/fx/moreFx";
import { STEPS } from "../src/modes/frames/fxStep";

describe("second set of effects", () => {
  it("each is in the menu once and on the arrows", () => {
    const ids = EFFECTS.map((e) => e.id); expect(new Set(ids).size).toBe(ids.length);
    for (const id of Object.keys(MORE)) { expect(ids).toContain(id); if (!RETIRED.has(id as never)) expect(STEPS).toContain(id); }
  });
  it("tint reads a colour", () => { expect(tint("#ff8000", 0.5)).toBe("rgba(255,128,0,0.5)"); expect(tint("#000000", 9)).toBe("rgba(0,0,0,1)"); });
  it("draws at any size and time without bad numbers, and undoes its own moves", () => {
    for (const id of Object.keys(MORE) as MoreId[]) for (const [w, h] of [[300, 200], [40, 400], [16, 16]]) for (const t of [0, 0.37, 99.9, 54321.1]) {
      let drawn = 0, depth = 0; const check = (v: unknown[]) => v.forEach((n) => { if (typeof n === "number" && !Number.isFinite(n)) throw new Error(`${id} at ${w}×${h}, t=${t}: ${n}`); });
      const own: any = { globalAlpha: 1, createImageData: (a: number, b: number) => ({ data: new Uint8ClampedArray(a * b * 4) }) };
      const ctx: any = new Proxy(own, { get: (o, k: string) => k in o ? o[k] : (...a: unknown[]) => { check(a); if (/fill|stroke|drawImage/.test(k)) drawn++; if (k === "save") depth++; if (k === "restore") depth--;
        if (k === "arc" && (a[2] as number) < 0) throw new Error(`${id}: negative radius`); if (k === "ellipse" && ((a[2] as number) < 0 || (a[3] as number) < 0)) throw new Error(`${id}: negative radius`);
        return k.startsWith("create") ? { addColorStop: (...c: unknown[]) => { check(c); if (/NaN/.test(String(c[1]))) throw new Error(id); } } : undefined; } });
      vi.stubGlobal("document", { createElement: () => ({ getContext: () => ctx }) });
      MORE[id]({ ctx, b: { x: 5, y: 7, w, h }, e: makeEffect(id, "#f5b04c"), t, level: 0.5 });
      expect(depth, id).toBe(0); if (id !== "eyes") expect(drawn, id).toBeGreaterThan(0);
    }
    vi.unstubAllGlobals();
  });
});
