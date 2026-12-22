// Line shapes up with each other: align, space evenly, match sizes. Works on warped and mesh shapes too.
import type { Surface } from "../../store/session";
import { boundsOf, mapSurface, surfaceOutline } from "./warp";

export type AlignOp = "left" | "centre" | "right" | "top" | "middle" | "bottom" | "spread-x" | "spread-y" | "same-w" | "same-h" | "same-size";

const box = (s: Surface) => boundsOf(surfaceOutline(s));
const shift = (s: Surface, dx: number, dy: number) => mapSurface(s, (p) => ({ x: p.x + dx, y: p.y + dy }));

/** The shapes the tools work on: the picked ones, or every shape if fewer than two are picked. */
export function alignTargets(all: Surface[], pick?: string[]): Surface[] {
  const p = all.filter((s) => pick?.includes(s.id));
  return p.length >= 2 ? p : all;
}

/** Locked shapes count towards the line-up but never move. `ref` is the shape whose size the others copy. */
export function align(all: Surface[], pick: string[] | undefined, op: AlignOp, ref?: string): Surface[] {
  const set = alignTargets(all, pick);
  if (set.length < 2) return all;
  const b = new Map(set.map((s) => [s.id, box(s)]));
  const g = boundsOf([...b.values()].flatMap((k) => [{ x: k.x0, y: k.y0 }, { x: k.x1, y: k.y1 }]));
  const next = new Map<string, Surface>();

  if (op === "spread-x" || op === "spread-y") {
    const [lo, hi] = op === "spread-x" ? (["x0", "x1"] as const) : (["y0", "y1"] as const);
    const row = [...set].sort((s, t) => b.get(s.id)![lo] + b.get(s.id)![hi] - b.get(t.id)![lo] - b.get(t.id)![hi]);
    const size = (s: Surface) => b.get(s.id)![hi] - b.get(s.id)![lo];
    const gap = (g[hi] - g[lo] - row.reduce((a, s) => a + size(s), 0)) / (row.length - 1);
    let at = g[lo];
    for (const s of row) { const d = at - b.get(s.id)![lo]; next.set(s.id, op === "spread-x" ? shift(s, d, 0) : shift(s, 0, d)); at += size(s) + gap; }
  } else if (op.startsWith("same")) {
    const r = b.get(set.find((s) => s.id === ref)?.id ?? set[0].id)!;
    for (const s of set) {
      const k = b.get(s.id)!, cx = (k.x0 + k.x1) / 2, cy = (k.y0 + k.y1) / 2;
      const kx = op === "same-h" ? 1 : (r.x1 - r.x0) / (k.x1 - k.x0 || 1), ky = op === "same-w" ? 1 : (r.y1 - r.y0) / (k.y1 - k.y0 || 1);
      next.set(s.id, mapSurface(s, (p) => ({ x: cx + (p.x - cx) * kx, y: cy + (p.y - cy) * ky })));
    }
  } else for (const s of set) {
    const k = b.get(s.id)!;
    next.set(s.id, op === "left" ? shift(s, g.x0 - k.x0, 0) : op === "right" ? shift(s, g.x1 - k.x1, 0)
      : op === "centre" ? shift(s, (g.x0 + g.x1 - k.x0 - k.x1) / 2, 0) : op === "top" ? shift(s, 0, g.y0 - k.y0)
      : op === "bottom" ? shift(s, 0, g.y1 - k.y1) : shift(s, 0, (g.y0 + g.y1 - k.y0 - k.y1) / 2));
  }
  return all.map((s) => (s.locked ? s : next.get(s.id) ?? s));
}
