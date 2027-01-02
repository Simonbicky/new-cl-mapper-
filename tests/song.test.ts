import { describe, expect, it, vi } from "vitest";
vi.hoisted(() => { (globalThis as any).document ??= { createElement: () => ({ getContext: () => null, setAttribute() {}, addEventListener() {} }) }; });
import { captureCue } from "../src/live/cues";
import { midiDo } from "../src/live/midi";
import { pagesOf } from "../src/live/pages";
import { addMark, blocks, clock, dropMark, dueAt, moveMark, peaksOf, readClock, ruler, setSong, snapped } from "../src/live/song";
import { newSession, type Session, type Song } from "../src/store/session";

const base = newSession("frames"), cue = (id: string, fade = 1) => ({ ...captureCue(base, id, fade), id });
const song: Song = { name: "S", dur: 60, marks: [{ id: "m2", cue: "B", at: 20 }, { id: "m1", cue: "A", at: 0 }, { id: "mx", cue: "gone", at: 5 }] };
const show: Session = { ...base, cues: [cue("A"), cue("B", 2)], mainSong: song, scenes: [{ id: "s2", name: "Two", cues: [cue("X")] }] };
const bs = blocks(pagesOf(show)[0]);

describe("song timeline", () => {
  it("each cue lasts until the next, and deleted cues drop out", () => expect(bs.map((b) => [b.cue.id, b.mark.at, b.end])).toEqual([["A", 0, 20], ["B", 20, 60]]));
  it("a fade starts early so the look lands on time, and a jump into the middle cuts", () => {
    expect(dueAt(bs, 18.9)!.block.cue.id).toBe("A"); expect(dueAt(bs, 19)).toMatchObject({ cut: false, block: { cue: { id: "B" } } }); expect(dueAt(bs, 45)!.cut).toBe(true);
    expect(dueAt(blocks({ ...pagesOf(show)[0], song: { ...song, marks: [{ id: "a", cue: "A", at: 10 }] } }), 2)).toBeNull();
  });
  it("marks are added, moved and removed, and stay inside the song", () => {
    const a = addMark(song, "A", 99); expect(a.song.marks.at(-1)).toEqual({ id: a.id, cue: "A", at: 59.9 });
    expect(moveMark(song, "m2", -4).marks[0].at).toBe(0); expect(dropMark(song, "m2").marks).toHaveLength(2);
  });
  it("sets the song on either kind of scene", () => { expect(setSong(show, null, undefined)).toEqual({ mainSong: undefined }); expect(setSong(show, "s2", song).scenes![0].song).toBe(song); });
  it("reads and writes times", () => { expect(clock(83.44)).toBe("1:23.4"); expect([readClock("1:23.4"), readClock("205"), readClock("abc")]).toEqual([83.4, 205, null]); });
  it("sticks to the playhead only when close", () => { expect(snapped(10.2, [0, 10], 0.3)).toBe(10); expect(snapped(11, [0, 10], 0.3)).toBe(11); });
  it("spaces the ruler to fit", () => { expect(ruler(180, 600)[1]).toBe(30); expect(ruler(180, 4800)[1]).toBe(5); });
  it("draws quiet and loud parts", () => { const d = new Float32Array(1000).fill(0.1); d.fill(0.5, 500); const p = peaksOf(d, 10); expect([p[0], p[9]]).toEqual([20, 99]); });
  it("program 2 can start the second scene", () => {
    const pc = (num: number) => ({ type: "pc" as const, ch: 1, num, value: 127 }), s = { ...show, midiPrograms: "scene" as const };
    expect([midiDo(s, pc(0)), midiDo(s, pc(1)), midiDo(s, pc(2))]).toEqual([{ act: "scene", id: "" }, { act: "scene", id: "s2" }, null]);
  });
});
