// The shapes as a list, front one first. A 3D shape is made of several sides, and counts as one thing here.
import type { Surface } from "../../store/session";

export type Layer = { key: string; name: string; parts: Surface[]; hidden: boolean; locked: boolean };
const shared = (names: string[]) => { let n = names[0]; for (const x of names) while (!x.startsWith(n)) n = n.slice(0, -1); return n.trim(); };
/** Front first. Sides of one 3D shape are together, where its front-most side is. */
export function layersOf(list: Surface[]): Layer[] {
  const out = new Map<string, Surface[]>();
  for (const s of [...list].reverse()) { const k = s.box ?? s.id; out.set(k, [...(out.get(k) ?? []), s]); }
  return [...out].map(([key, parts]) => ({ key, name: parts.length > 1 ? shared(parts.map((p) => p.name)) || parts[0].name : parts[0].name, parts, hidden: parts.every((p) => p.hidden), locked: parts.every((p) => p.locked) }));
}
/** Move a layer to a place in that list. */
export function moveLayer(list: Surface[], key: string, to: number): Surface[] {
  const l = layersOf(list), from = l.findIndex((x) => x.key === key); if (from < 0) return list;
  const [x] = l.splice(from, 1); l.splice(Math.max(0, Math.min(l.length, to)), 0, x);
  const at = new Map(list.map((s, i) => [s.id, i])); // sides keep their own order
  return l.reverse().flatMap((y) => [...y.parts].sort((a, b) => at.get(a.id)! - at.get(b.id)!));
}
export const patchLayer = (list: Surface[], key: string, p: Partial<Surface>): Surface[] => list.map((s) => ((s.box ?? s.id) === key ? { ...s, ...p } : s));
/** A new name for the whole thing; each side keeps its own ending. */
export const nameLayer = (list: Surface[], l: Layer, name: string): Surface[] => list.map((s) => ((s.box ?? s.id) !== l.key ? s : { ...s, name: l.parts.length > 1 ? `${name}${s.name.slice(l.name.length)}` : name }));
