import { describe, expect, it } from "vitest";
import { blank, makeSurface, rect } from "../src/modes/frames/model";
import { applyLayout } from "../src/modes/frames/layouts";
import { nextEffect, STEPS, stepFx, topEffect } from "../src/modes/frames/fxStep";
import { makeEffect } from "../src/modes/fx/effects";

const fx = (...ids: any[]) => ({ kind: "effects" as const, effects: ids.map((i) => makeEffect(i, "#123456", { speed: 2, react: true })) });
const s = { ...makeSurface("rect", rect(0, 0, 1, 1), "a"), id: "a", content: fx("wash", "fire") };

describe("stepping through effects", () => {
  it("visits every step once, then comes back round; back undoes next", () => {
    let e = makeEffect(STEPS[0]); const seen = new Set<string>();
    for (const _ of STEPS) { seen.add(e.id); expect(nextEffect(nextEffect(e, 1), -1).id).toBe(e.id); e = nextEffect(e, 1); }
    expect(seen.size).toBe(STEPS.length); expect(e.id).toBe(STEPS[0]);
  });
  it("never lands on strobe, and can leave it", () => {
    expect(STEPS).not.toContain("strobe"); expect(nextEffect(makeEffect("strobe"), 1).id).toBe("chase"); expect(nextEffect(makeEffect("strobe"), -1).id).toBe("pulse");
  });
  it("changes only the top effect and keeps its settings", () => {
    const f = stepFx({ ...blank(), surfaces: [s], sel: "a" }, 1), e = f.surfaces[0].content!.effects!;
    expect(e[0]).toEqual(s.content.effects[0]); expect(e[1]).toMatchObject({ id: "smoke", color: "#123456", speed: 2, react: true });
  });
  it("works on the chosen window only, and does nothing without an effect", () => {
    const w = applyLayout(s, "collage"), f = { ...blank(), surfaces: [w], sel: "a", selCell: w.cells![0].id };
    const n = stepFx(f, 1).surfaces[0].cells!; expect(n[0].content.effects!.at(-1)!.id).toBe("smoke"); expect(n[1]).toBe(w.cells![1]);
    const none = { ...f, selCell: w.cells![1].id }; expect(topEffect(none)).toBeUndefined(); expect(stepFx(none, 1)).toBe(none);
  });
});
