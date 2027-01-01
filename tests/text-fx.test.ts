import { describe, expect, it } from "vitest";
import { fitWords, MOVES, paintText, STYLES, typed } from "../src/modes/fx/textFx";
import { FONTS } from "../src/modes/fx/fonts";
import { makeEffect } from "../src/modes/fx/effects";
const width = (s: string) => s.length * 0.5;
describe("text effects", () => {
  it("wraps to fill a tall box, stays on one line in a wide one, and always fits", () => {
    const w = "happy wedding day to you".split(" "), wide = fitWords(w, width, 1000, 60, 1.2), tall = fitWords(w, width, 200, 600, 1.2);
    expect(wide.lines).toHaveLength(1); expect(tall.lines.length).toBeGreaterThan(2); expect(tall.lines.join(" ")).toBe(w.join(" "));
    for (const [f, W, H] of [[wide, 1000, 60], [tall, 200, 600]] as const) { expect(Math.max(...f.lines.map(width)) * f.size).toBeLessThanOrEqual(W + 1e-6); expect(f.lines.length * 1.2 * f.size).toBeLessThanOrEqual(H + 1e-6); }
  });
  it("types a letter each quarter beat, waits, then starts over", () => { expect(typed(0, 8).shown).toBe(1); expect(typed(1, 8).shown).toBe(5); expect(typed(5, 8).shown).toBe(8); expect(typed(6, 8).shown).toBe(1); });
  it("every move, fill and font draws without bad numbers, and empty text draws nothing", () => {
    let drawn = 0; const ok = (...v: unknown[]) => { for (const n of v) if (typeof n === "number") expect(Number.isFinite(n)).toBe(true); };
    const ctx: any = { globalAlpha: 1, measureText: (s: string) => ({ width: s.length * 10, actualBoundingBoxLeft: 0, actualBoundingBoxRight: s.length * 10 }), fillText: (...a: unknown[]) => { drawn++; ok(...a); }, strokeText: (...a: unknown[]) => { drawn++; ok(...a); }, fillRect: ok, translate: ok, scale: ok };
    for (const m of MOVES) for (const s of STYLES) for (const f of FONTS) for (const t of [0, 0.3, 7.9, 123.4]) { ctx.globalAlpha = 1; const n = drawn; paintText(ctx, { x: 0, y: 0, w: 300, h: 200 }, makeEffect("text", "#fff", { move: m.id, style: s.id, font: f.id, text: "Ceol Álainn" }), t); ok(ctx.globalAlpha); expect(drawn).toBeGreaterThan(n); }
    const n = drawn; paintText(ctx, { x: 0, y: 0, w: 300, h: 200 }, makeEffect("text", "#fff", { text: "  " }), 1); expect(drawn).toBe(n);
  });
});
