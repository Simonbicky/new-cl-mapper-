// Scenes as tabs: the working cue list is the first one, and every saved scene is another. They are edited in
// place, so there is nothing to open or save back. null means the first tab.
import { uid, type Cue, type CueScene, type Session, type Song } from "../store/session";
import { captureCue, isStopped, lookOf } from "./cues";

export type PageId = string | null;
export type Page = { id: PageId; name: string; cues: Cue[]; loop: boolean; song?: Song };
export const pagesOf = (s: Session): Page[] => [
  { id: null, name: s.mainName || "Scene 1", cues: s.cues ?? [], loop: !!s.cueLoop, song: s.mainSong },
  ...(s.scenes ?? []).map((x) => ({ id: x.id, name: x.name, cues: x.cues, loop: !!x.loop, song: x.song })),
];
/** The tab being looked at, which need not be the one playing. */
export const viewed = (s: Session): Page => { const p = pagesOf(s); return p.find((x) => x.id === (s.page ?? null)) ?? p[0]; };
export const playingId = (s: Session): PageId => ((s.cueIdx ?? -1) >= 0 || s.playing ? s.playing ?? null : null);
const idle = (s: Session) => (s.cueIdx ?? -1) < 0;

/** Change tabs' cues and keep the lit cue lit wherever it ends up. If it has gone, GO carries on from the gap. */
export function setCues(s: Session, next: Map<PageId, Cue[]>): Partial<Session> {
  const live = pagesOf(s).find((p) => p.id === (s.playing ?? null)), at = s.cueIdx ?? -1, lit = live?.cues[at]?.id;
  const main = next.get(null), scenes = s.scenes?.map((x) => (next.has(x.id) ? { ...x, cues: next.get(x.id)! } : x));
  const out: Partial<Session> = { ...(main ? { cues: main } : {}), ...(scenes ? { scenes } : {}) };
  const now = next.get(s.playing ?? null);
  if (now && at >= 0) { const i = now.findIndex((c) => c.id === lit); out.cueIdx = i >= 0 ? i : Math.min(at, now.length) - 1; }
  return out;
}
/** Look at a tab. With nothing playing, GO will start there. */
export const viewPage = (s: Session, id: PageId): Partial<Session> => ({ page: id ?? undefined, ...(idle(s) ? { playing: id ?? undefined } : {}) });

export const COLOURS = ["#f5b04c", "#4aa8ff", "#ff6ad5", "#3fd0b6", "#8e7bff", "#ef6b5b", "#8ccf4d", "#8a909c"];
const freeName = (names: string[], word: string) => { let n = names.length + 1; while (names.includes(`${word} ${n}`)) n++; return `${word} ${n}`; };
export function addPage(s: Session): { id: string; change: Partial<Session> } {
  const x: CueScene = { id: uid(), name: freeName(pagesOf(s).map((p) => p.name), "Scene"), cues: [] };
  return { id: x.id, change: { scenes: [...(s.scenes ?? []), x], ...viewPage(s, x.id) } };
}
export function renamePage(s: Session, id: PageId, name: string): Partial<Session> { return id === null ? { mainName: name } : { scenes: s.scenes?.map((x) => (x.id === id ? { ...x, name } : x)) }; }
export function loopPage(s: Session, id: PageId, loop: boolean): Partial<Session> { return id === null ? { cueLoop: loop } : { scenes: s.scenes?.map((x) => (x.id === id ? { ...x, loop } : x)) }; }
/** Delete a tab. The first one is only emptied, because a show always has somewhere to put cues. */
export function removePage(s: Session, id: PageId): Partial<Session> {
  const on = (s.playing ?? null) === id, off = on ? { playing: undefined, cueIdx: -1 } : {};
  return id === null ? { cues: [], mainSong: undefined, ...off } : { scenes: s.scenes?.filter((x) => x.id !== id), page: undefined, ...off };
}

/** Save what's on screen as a new cue at the end of a tab. */
export function addLook(s: Session, thumb?: string, id: PageId = viewed(s).id): { cue: Cue; page: Page; change: Partial<Session> } {
  const page = pagesOf(s).find((p) => p.id === id)!, lit = isStopped(s) ? { ...s, frames: { ...s.frames, blackout: false } } : s;
  const cue = { ...captureCue(lit, freeName(page.cues.map((c) => c.name), "Cue")), thumb, colour: COLOURS[page.cues.length % 7] }, cues = [...page.cues, cue];
  // it is what's on screen, so it's the lit cue, unless another tab is in the middle of playing
  const here = idle(s) || (s.playing ?? null) === id;
  return { cue, page, change: { ...setCues(s, new Map([[id, cues]])), ...(here ? { playing: id ?? undefined, cueIdx: cues.length - 1 } : {}) } };
}
export const patchCue = (s: Session, page: PageId, id: string, p: Partial<Cue>): Partial<Session> => setCues(s, new Map([[page, pagesOf(s).find((x) => x.id === page)!.cues.map((c) => (c.id === id ? { ...c, ...p } : c))]]));
/** Save what's on screen over a cue, keeping its name, timing and colour. */
export function updateLook(s: Session, page: PageId, id: string, thumb?: string): Partial<Session> {
  const { mode, frames, fx, ghostMediaId } = captureCue(s, "");
  return patchCue(s, page, id, { mode, frames, fx, ghostMediaId, thumb, steps: undefined });
}
export const removeCue = (s: Session, page: PageId, id: string) => setCues(s, new Map([[page, pagesOf(s).find((x) => x.id === page)!.cues.filter((c) => c.id !== id)]]));
export function copyCue(s: Session, page: PageId, id: string): Partial<Session> {
  const l = pagesOf(s).find((x) => x.id === page)!.cues, i = l.findIndex((c) => c.id === id);
  return i < 0 ? {} : setCues(s, new Map([[page, [...l.slice(0, i + 1), { ...JSON.parse(JSON.stringify(l[i])), id: uid(), name: `${l[i].name} copy` }, ...l.slice(i + 1)]]]));
}
/** Drag a cue: to just before another cue, or to the end of a tab. */
export function moveCue(s: Session, from: PageId, id: string, to: PageId, before?: string): Partial<Session> {
  const pages = pagesOf(s), a = pages.find((p) => p.id === from), b = pages.find((p) => p.id === to), cue = a?.cues.find((c) => c.id === id);
  if (!a || !b || !cue || before === id) return {};
  const left = a.cues.filter((c) => c.id !== id), target = from === to ? left : b.cues, i = before ? target.findIndex((c) => c.id === before) : -1;
  const put = i < 0 ? [...target, cue] : [...target.slice(0, i), cue, ...target.slice(i)];
  return setCues(s, from === to ? new Map([[to, put]]) : new Map([[from, left], [to, put]]));
}

/** The lit cue, and whether the screen has been changed since it came on. */
export function litCue(s: Session): { page: Page; cue: Cue; idx: number; changed: boolean } | null {
  const page = pagesOf(s).find((p) => p.id === (s.playing ?? null)), idx = s.cueIdx ?? -1, cue = page?.cues[idx];
  if (!page || !cue) return null;
  const tidy = (v: unknown) => JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().filter((k) => x[k] !== undefined).map((k) => [k, x[k]])) : x));
  const was = new Map(cue.frames.surfaces.map((l) => [l.id, l]));
  const changed = !cue.steps && cue.mode === s.mode && !s.frames.blackout && (s.frames.surfaces.some((x) => !was.has(x.id) || tidy(lookOf(x)) !== tidy(was.get(x.id))));
  return { page, cue, idx, changed };
}
