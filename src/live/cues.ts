// Cues: saved looks you step through live with a Go button. A cue remembers what each shape shows,
// the FX effects and the ghost clip, and which tab is on screen, but never where shapes are, so lining
// things up after recording cues doesn't get undone.
import { uid, type Cue, type Session, type Surface, type SurfaceLook } from "../store/session";

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export function lookOf(s: Surface): SurfaceLook {
  return clone({
    id: s.id, content: s.content, mediaId: s.mediaId, fit: s.fit, opacity: s.opacity, brightness: s.brightness,
    mat: s.mat, masks: s.masks, soft: s.soft, googly: s.googly, hidden: s.hidden, contrast: s.contrast, saturation: s.saturation, hue: s.hue, cells: s.cells?.map((c) => ({ id: c.id, content: c.content, shape: c.shape })),
  });
}

export function captureCue(s: Session, name: string, fade = 1): Cue {
  return {
    id: uid(), name, fade, mode: s.mode,
    frames: { surfaces: s.frames.surfaces.map(lookOf), blackout: s.frames.blackout },
    fx: s.fx.shapes.map((x) => clone({ id: x.id, effects: x.effects })),
    ghostMediaId: s.ghost.mediaId,
  };
}

/** The session changes a cue makes. Shapes added after the cue was recorded are left as they are. */
export function applyCue(s: Session, cue: Cue): Partial<Session> {
  const looks = new Map(cue.frames.surfaces.map((l) => [l.id, l]));
  const fxs = new Map(cue.fx.map((x) => [x.id, x]));
  return {
    mode: cue.mode,
    frames: {
      ...s.frames, blackout: cue.frames.blackout,
      surfaces: s.frames.surfaces.map((surf) => {
        const l = looks.get(surf.id);
        if (!l) return surf;
        const { cells, ...rest } = clone(l);
        const byId = new Map((cells ?? []).map((c) => [c.id, c]));
        return {
          ...surf, ...rest, googly: l.googly, hidden: l.hidden, contrast: l.contrast, saturation: l.saturation, hue: l.hue,
          cells: surf.cells?.map((c) => { const k = byId.get(c.id); return k ? { ...c, content: k.content, shape: k.shape } : c; }),
        };
      }),
    },
    fx: { ...s.fx, shapes: s.fx.shapes.map((x) => (fxs.has(x.id) ? { ...x, effects: clone(fxs.get(x.id)!.effects) } : x)) },
    ghost: { ...s.ghost, mediaId: cue.ghostMediaId ?? s.ghost.mediaId },
  };
}

/** Index after pressing Go (wraps to the start) or Back. -1 means no cue has run yet. */
export function stepIdx(idx: number | undefined, n: number, dir: 1 | -1): number {
  if (!n) return -1;
  const i = idx ?? -1;
  return dir > 0 ? (i + 1) % n : Math.max(0, i - 1);
}

/** The look a cue shows at a step (a plain cue is its own only step). */
export const stepOf = (c: Cue, step: number): Cue => c.steps?.[step] ?? c;

/** Where a timed cue goes when its time is up, or null if it waits for GO (or the list has ended). */
export function autoNext(cues: Cue[], idx: number, step: number, loop: boolean): { idx: number; step: number } | null {
  const c = cues[idx];
  if (!c || !(stepOf(c, step).hold! > 0) || stepOf(c, step).end === "stop") return null;
  if (c.steps && step + 1 < c.steps.length) return { idx, step: step + 1 };
  if (idx + 1 < cues.length) return { idx: idx + 1, step: 0 };
  return loop && cues.length ? { idx: 0, step: 0 } : null;
}

/** The cues GO and Back step through: a scene's, or the working list. */
export const cuesIn = (s: Session, playing = s.playing): Cue[] => (playing ? s.scenes?.find((x) => x.id === playing)?.cues : s.cues) ?? [];
export const loops = (s: Session, playing = s.playing): boolean => !!(playing ? s.scenes?.find((x) => x.id === playing)?.loop : s.cueLoop);

/** Stopped: black, with no cue on, so GO starts from the top. */
export const isStopped = (s: Session) => s.frames.blackout && (s.cueIdx ?? -1) < 0;
export const stopped = (s: Session): Partial<Session> => ({ cueIdx: -1, frames: { ...s.frames, blackout: true } });
