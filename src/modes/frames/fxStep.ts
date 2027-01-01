// Stepping through the effects from the stage, without opening a menu.
import type { Content, Effect, FramesState } from "../../store/session";
import { EFFECTS } from "../fx/effects";
import { surfaceContent } from "./layouts";

/** What the arrows go through. Strobe is left out so nobody lands on it by surprise; text and video need setting up. All three stay in the menu. */
export const STEPS = EFFECTS.filter((e) => !["strobe", "text", "media"].includes(e.id)).map((e) => e.id);

/** The next or previous effect, round and round. Colour, speed, strength and the rest are kept. */
export function nextEffect(e: Effect, dir: 1 | -1): Effect {
  const at = STEPS.indexOf(e.id);
  // from one the arrows skip, carry on from its place in the full list
  const all = EFFECTS.map((x) => x.id);
  let i = all.indexOf(e.id);
  if (at < 0) do { i = (i + dir + all.length) % all.length; } while (!STEPS.includes(all[i]));
  return { ...e, id: at < 0 ? all[i] : STEPS[(at + dir + STEPS.length) % STEPS.length] };
}

const target = (f: FramesState): Content | undefined => {
  const s = f.surfaces.find((x) => x.id === f.sel);
  return s && (s.cells ? s.cells.find((c) => c.id === f.selCell)?.content : surfaceContent(s));
};
/** The effect the arrows change: the top one on the chosen shape or window. */
export function topEffect(f: FramesState): Effect | undefined {
  const c = target(f);
  return c?.kind === "effects" ? c.effects?.at(-1) : undefined;
}
export function stepFx(f: FramesState, dir: 1 | -1): FramesState {
  const c = target(f), top = topEffect(f);
  if (!c || !top) return f;
  const content: Content = { ...c, effects: [...c.effects!.slice(0, -1), nextEffect(top, dir)] };
  return { ...f, surfaces: f.surfaces.map((s) => (s.id !== f.sel ? s : s.cells ? { ...s, cells: s.cells.map((k) => (k.id === f.selCell ? { ...k, content } : k)) } : { ...s, content })) };
}
