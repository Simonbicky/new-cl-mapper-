// A song on a scene: a timeline with cues placed on it. Where everything sits, with no playing or drawing.
import { uid, type Cue, type Mark, type Session, type Song } from "../store/session";
import type { Page, PageId } from "./pages";

export const clock = (t: number) => `${Math.floor(Math.max(0, t) / 60)}:${(Math.max(0, t) % 60).toFixed(1).padStart(4, "0")}`;
/** "3:25", "3:25.5" or "205" to seconds. */
export function readClock(v: string): number | null { const m = /^\s*(?:(\d+):)?(\d+(?:\.\d+)?)\s*$/.exec(v); return m ? +(m[1] ?? 0) * 60 + +m[2] : null; }

export type Block = { mark: Mark; cue: Cue; idx: number; end: number };
/** The placed cues in order, each lasting until the next. Marks whose cue has been deleted or moved away are left out. */
export function blocks(page: Page): Block[] {
  const s = page.song; if (!s) return [];
  const l = s.marks.map((mark) => ({ mark, idx: page.cues.findIndex((c) => c.id === mark.cue) })).filter((x) => x.idx >= 0 && x.mark.at < s.dur).sort((a, b) => a.mark.at - b.mark.at);
  return l.map((x, i) => ({ ...x, cue: page.cues[x.idx], end: l[i + 1]?.mark.at ?? s.dur }));
}
/** A fade dips through black and changes over half way, so it starts early enough for the new look to land on the mark. */
export const leadOf = (c: Cue) => Math.max(0, c.fade) / 2;
/** Which placed cue should be on at a time in the song, and whether to cut to it because its moment has passed. */
export function dueAt(bs: Block[], t: number): { block: Block; cut: boolean } | null {
  let due: Block | null = null;
  for (const b of bs) if (b.mark.at - leadOf(b.cue) <= t + 0.005) due = b;
  return due && { block: due, cut: t - due.mark.at > 0.25 };
}
const round = (v: number) => Math.round(v * 100) / 100;
const fit = (song: Song, at: number) => round(Math.min(Math.max(0, at), Math.max(0, song.dur - 0.1)));
export const addMark = (song: Song, cue: string, at: number): { song: Song; id: string } => { const id = uid(); return { id, song: { ...song, marks: [...song.marks, { id, cue, at: fit(song, at) }] } }; };
export const moveMark = (song: Song, id: string, at: number): Song => ({ ...song, marks: song.marks.map((m) => (m.id === id ? { ...m, at: fit(song, at) } : m)) });
export const dropMark = (song: Song, id: string): Song => ({ ...song, marks: song.marks.filter((m) => m.id !== id) });
export const setSong = (s: Session, page: PageId, song?: Song): Partial<Session> => (page === null ? { mainSong: song } : { scenes: s.scenes?.map((x) => (x.id === page ? { ...x, song } : x)) });
/** Stick to something close by, such as the playhead. */
export const snapped = (at: number, to: number[], within: number) => { const n = to.filter((v) => Math.abs(v - at) <= within).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0]; return n ?? at; };
/** Time marks for the ruler, at a spacing that stays readable. */
export function ruler(dur: number, px: number): number[] { const step = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300].find((s) => (s / dur) * px >= 56) ?? 600; return Array.from({ length: Math.floor(dur / step) + 1 }, (_, i) => i * step); }

/** The loudness of a song in equal slices, 0 to 99, for drawing. */
export function peaksOf(data: Float32Array, n = 900): number[] {
  const out: number[] = [], size = data.length / n; let top = 0.0001;
  for (let i = 0; i < n; i++) { let m = 0; for (let j = Math.floor(i * size); j < Math.floor((i + 1) * size); j += 4) m = Math.max(m, Math.abs(data[j])); out.push(m); top = Math.max(top, m); }
  return out.map((v) => Math.round((v / top) * 99));
}
export async function readSong(file: Blob): Promise<{ dur: number; peaks: number[] }> {
  const buf = await file.arrayBuffer(), audio = await new OfflineAudioContext(1, 1, 22050).decodeAudioData(buf); // a low rate keeps a long song small in memory
  return { dur: round(audio.duration), peaks: peaksOf(audio.getChannelData(0)) };
}
