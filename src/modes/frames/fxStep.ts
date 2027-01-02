// Stepping through the effects from the stage, without opening a menu.
import type { Content, Effect, FramesState } from "../../store/session";
import { MOVES } from "../fx/textFx";
import { EFFECTS, RETIRED } from "../fx/effects";
import { surfaceContent } from "./layouts";

/** What the arrows go through. Text and video need setting up first, and Dancefloor turns a camera on, so they stay in the menu. */
export const STEPS = EFFECTS.filter((e) => !["text", "media", "dance", "band", "words"].includes(e.id) && !RETIRED.has(e.id)).map((e) => e.id);

const moveAt = (e: Effect) => Math.max(0, MOVES.findIndex((m) => m.id === (e.move ?? "scroll")));
/** What the bar says: the name, and where it is in the list. */
export function stepLabel(e: Effect): { name: string; at: number; of: number } {
  if (e.id === "text") return { name: `Text: ${MOVES[moveAt(e)].label}`, at: moveAt(e) + 1, of: MOVES.length };
  return { name: EFFECTS.find((x) => x.id === e.id)?.label ?? "", at: STEPS.indexOf(e.id) + 1, of: STEPS.length };
}

/** The next or previous effect, round and round. Colour, speed, strength and the rest are kept. */
export function nextEffect(e: Effect, dir: 1 | -1): Effect {
  // with words up, the arrows go through the ways they move, so the words aren't lost
  if (e.id === "text") return { ...e, move: MOVES[(moveAt(e) + dir + MOVES.length) % MOVES.length].id };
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
