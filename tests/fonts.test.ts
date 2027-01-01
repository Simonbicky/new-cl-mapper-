import { describe, expect, it, vi } from "vitest";
import { canvasFont, fontOf, FONTS } from "../src/modes/fx/fonts";
describe("text fonts", () => {
  it("older shows, with no font saved, look as they did", () => { expect(canvasFont(undefined, 40)).toBe("800 40px -apple-system, system-ui, sans-serif"); expect(fontOf("nope" as any).id).toBe("modern"); });
  it("loads each font once", () => {
    const load = vi.fn(async () => []); vi.stubGlobal("document", { fonts: { load } });
    canvasFont("neon", 20); canvasFont("neon", 30); canvasFont("gothic", 20); expect(load).toHaveBeenCalledTimes(2); vi.unstubAllGlobals();
  });
  it("every font is different", () => expect(new Set(FONTS.map((f) => f.family)).size).toBe(FONTS.length));
});
