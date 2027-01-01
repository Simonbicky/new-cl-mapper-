// Which videos loop. Every video element registers here, so the Loop switches reach all of them:
// mapped shapes, backgrounds, the ghost, the 3D scene and the output window.
// A video that isn't looping plays once and stays on its last frame.
export type LoopSettings = { loopAll?: boolean; loops?: Record<string, boolean> };
let now: LoopSettings = {};
export const loopSettings = () => now;
/** A video with clip settings looks after its own looping. */
export type Driver = { loop: () => void; restart: () => void };
const vids = new Map<HTMLVideoElement, string>(), drivers = new Map<HTMLVideoElement, Driver>();

/** A video's own setting if it has one, otherwise the setting for all videos (on). */
export const loopsFor = (s: LoopSettings, id: string) => s.loops?.[id] ?? s.loopAll ?? true;
/** The "Loop all videos" switch: applies to every video, replacing their own settings. */
export const withLoopAll = (on: boolean): LoopSettings => ({ loopAll: on, loops: {} });
export const withLoop = (s: LoopSettings, id: string, on: boolean): LoopSettings => ({ loops: { ...s.loops, [id]: on } });

const play = (v: HTMLVideoElement) => { Promise.resolve(v.play()).catch(() => {}); };

export function trackVideo(v: HTMLVideoElement, id: string, driver?: Driver) {
  vids.set(v, id); if (driver) drivers.set(v, driver); else v.loop = loopsFor(now, id);
  return () => { vids.delete(v); drivers.delete(v); };
}
export function applyLoops(s: LoopSettings) {
  now = s;
  for (const [v, id] of vids) {
    const d = drivers.get(v); if (d) { d.loop(); continue; }
    const done = v.ended; // read first: browsers stop reporting "ended" once loop is on
    v.loop = loopsFor(s, id);
    if (v.loop && done) play(v);
  }
}
/** Start play-once videos from the beginning (all of them, or just these ids). Looping videos carry on. */
export function restartOnce(ids?: Iterable<string>) {
  const only = ids && new Set(ids);
  for (const [v, id] of vids) if (!loopsFor(now, id) && (!only || only.has(id))) { const d = drivers.get(v); if (d) { d.restart(); continue; } v.currentTime = 0; play(v); }
}
