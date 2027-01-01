import { describe, expect, it } from "vitest";
import { geminiPrompt } from "../src/modes/railway/gemini";
import { lumaKey } from "../src/media/bakeGhost";
import { SPOTS, railwayDefaults } from "../src/modes/railway/platform";

describe("railway", () => {
  it("Gemini prompt asks for what the illusion needs", () => {
    const p = geminiPrompt("walk").toLowerCase();
    for (const k of ["1920s", "pure black", "full body", "ardee", "no other"]) expect(p).toContain(k);
  });
  it("each action asks for a different movement", () => {
    expect(geminiPrompt("bench")).not.toEqual(geminiPrompt("wave"));
    expect(geminiPrompt("bench").toLowerCase()).toContain("bench");
  });
  it("black stays see-through and the figure stays solid", () => {
    expect(lumaKey(0, 0, 0)).toBe(0);
    expect(lumaKey(8, 8, 8)).toBe(0); // video noise near black
    expect(lumaKey(200, 190, 180)).toBe(1);
  });
  it("platform spots sit on the platform", () => {
    for (const s of Object.values(SPOTS)) { expect(s.x).toBeGreaterThan(0); expect(s.x).toBeLessThan(1); expect(s.feet).toBeGreaterThan(0.5); expect(s.feet).toBeLessThan(1); }
  });
  it("starts with the backdrop showing and no passengers", () => {
    const d = railwayDefaults();
    expect(d.showBackdrop).toBe(true); expect(d.passengers).toEqual([]);
  });
});

import { bodyPrompt } from "../src/modes/railway/gemini";
describe("face-only selfie", () => {
  it("first ask builds a full body from the face, on black, head to toe", () => {
    const p = bodyPrompt().toLowerCase();
    for (const k of ["face", "full-body", "head to toe", "pure black", "1920s"]) expect(p).toContain(k);
  });
  it("second ask animates the picture Gemini just made", () => expect(geminiPrompt("wave").toLowerCase()).toContain("this picture"));
});

import { changeStation, spotsFor, STATIONS } from "../src/modes/railway/platform";
describe("station backdrops", () => {
  it("ready-made ones are in the app", () => { for (const s of STATIONS) if (s.id) expect(Object.keys(import.meta.glob("../public/library/*.jpg"))).toContain(`../public/library/${s.id.slice(4)}`); });
  it("people on a marked spot move with the station, dragged ones stay", () => {
    const at = spotsFor(undefined).walk, mk = (id: string, x: number) => ({ id, mediaId: "m", spot: "walk" as const, x, feet: at.feet, scale: at.scale, flip: true });
    const r = { showBackdrop: false, action: "walk" as const, passengers: [mk("a", at.x), mk("b", 0.11)] }, n = changeStation(r, STATIONS[0].id);
    expect(n.passengers![0]).toMatchObject(({ x: spotsFor(STATIONS[0].id).walk.x })); expect(n.passengers![1]).toBe(r.passengers[1]); expect(n.showBackdrop).toBe(true);
  });
});
