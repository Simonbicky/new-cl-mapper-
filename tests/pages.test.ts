import { describe, expect, it, vi } from "vitest";
vi.hoisted(() => { (globalThis as any).document ??= { createElement: () => ({ getContext: () => null, setAttribute() {}, addEventListener() {} }) }; });
import { applyCue, captureCue, stepIdx } from "../src/live/cues";
import { addLook, addPage, copyCue, litCue, moveCue, pagesOf, removeCue, removePage, updateLook, viewed, viewPage } from "../src/live/pages";
import { threeFrames } from "../src/modes/frames/model";
import { newSession, type Session } from "../src/store/session";

const base: Session = { ...newSession("frames"), frames: threeFrames() };
const named = (...n: string[]) => n.map((x) => ({ ...captureCue(base, x), id: x }));
const names = (s: Session, i: number) => pagesOf(s)[i].cues.map((c) => c.name).join("");
const show: Session = { ...base, cues: named("A", "B", "C"), scenes: [{ id: "s2", name: "Song", cues: named("X", "Y") }], cueIdx: 1 };
const on = (s: Session, p: Partial<Session>) => ({ ...s, ...p });

describe("scenes as tabs", () => {
  it("the cue list is the first tab, and saved scenes follow", () => { expect(pagesOf(show).map((p) => p.name)).toEqual(["Scene 1", "Song"]); expect(viewed(on(show, { page: "gone" })).id).toBeNull(); });
  it("adds what's on screen and lights it, without disturbing another scene that's playing", () => {
    const a = on(base, addLook(base).change); expect(a.cues).toHaveLength(1); expect(a.cueIdx).toBe(0);
    const b = on(show, addLook(show, undefined, "s2").change); expect(names(b, 1)).toBe("XYCue 3"); expect([b.playing, b.cueIdx]).toEqual([undefined, 1]);
  });
  it("moving cues keeps the lit one lit", () => {
    const a = on(show, moveCue(show, null, "B", null, "A")); expect(names(a, 0)).toBe("BAC"); expect(a.cueIdx).toBe(0);
    const b = on(show, moveCue(show, null, "A", null)); expect(names(b, 0)).toBe("BCA"); expect(b.cueIdx).toBe(0);
    const c = on(show, moveCue(show, null, "A", "s2", "Y")); expect([names(c, 0), names(c, 1)]).toEqual(["BC", "XAY"]); expect(c.cueIdx).toBe(0);
  });
  it("when the lit cue is deleted or moved away, GO carries on from the gap", () => {
    const a = on(show, removeCue(show, null, "B")); expect(a.cues![stepIdx(a.cueIdx, 2, 1)].name).toBe("C");
    const b = on(show, moveCue(show, null, "B", "s2")); expect(b.cues![stepIdx(b.cueIdx, 2, 1)].name).toBe("C");
  });
  it("looking at a tab mid-show doesn't change what GO does; with nothing playing it does", () => {
    expect(on(show, viewPage(show, "s2")).playing).toBeUndefined(); const idle = on(show, { cueIdx: -1 }); expect(on(idle, viewPage(idle, "s2")).playing).toBe("s2");
  });
  it("new scenes get a free name, and deleting the playing one stops it", () => {
    const r = addPage(show), a = on(show, r.change); expect(pagesOf(a)[2].name).toBe("Scene 3"); expect(viewed(a).id).toBe(r.id);
    const p = on(show, { playing: "s2", cueIdx: 1, page: "s2" }), d = on(p, removePage(p, "s2")); expect([d.playing, d.cueIdx, d.scenes!.length]).toEqual([undefined, -1, 0]);
  });
  it("copies sit beside the original", () => expect(names(on(show, copyCue(show, null, "A")), 0)).toBe("AA copyBC"));
  it("offers to update a cue only once the screen has changed, and keeps its timing", () => {
    let s = on(base, addLook(base).change); s = on(s, { cues: [{ ...s.cues![0], name: "Mine", hold: 5, colour: "#fff" }] }); expect(litCue(s)!.changed).toBe(false);
    expect(litCue(on(s, applyCue(s, s.cues![0])))!.changed).toBe(false);
    const t = on(s, { frames: { ...s.frames, surfaces: s.frames.surfaces.map((x, i) => (i ? x : { ...x, opacity: 0.3 })) } }); expect(litCue(t)!.changed).toBe(true);
    const moved = on(s, { frames: { ...s.frames, surfaces: s.frames.surfaces.map((x) => ({ ...x, corners: x.corners.map((p) => ({ x: p.x + 0.1, y: p.y })) as any })) } }); expect(litCue(moved)!.changed).toBe(false); // places aren't part of a cue
    const u = on(t, updateLook(t, null, s.cues![0].id)); expect(u.cues![0]).toMatchObject({ name: "Mine", hold: 5, colour: "#fff" }); expect(litCue(u)!.changed).toBe(false);
  });
});
