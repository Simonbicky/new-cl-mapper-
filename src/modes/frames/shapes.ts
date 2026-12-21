// Every shape is one or more outlines in the 0–1 box of a surface (or window, or mask).
// Outlines are filled even-odd, so a second outline inside the first cuts a hole (ring, border).
import type { Pt, ShapeId } from "../../store/session";

type Polys = Pt[][];
const P = (x: number, y: number): Pt => ({ x, y });
const TAU = Math.PI * 2;

const ellipse = (cx: number, cy: number, rx: number, ry: number, n = 72): Pt[] =>
  Array.from({ length: n }, (_, i) => P(cx + rx * Math.cos((i / n) * TAU), cy + ry * Math.sin((i / n) * TAU)));

/** Regular polygon with a point (or flat edge) at the top. */
const regular = (n: number, flatTop = false): Pt[] =>
  Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU - Math.PI / 2 + (flatTop ? Math.PI / n : 0); return P(0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)); });

const star = (points: number, inner: number): Pt[] =>
  Array.from({ length: points * 2 }, (_, i) => { const a = (i / (points * 2)) * TAU - Math.PI / 2, r = i % 2 ? 0.5 * inner : 0.5; return P(0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)); });

/** Quadratic curve from a to b bending towards c, without its first point. */
const quad = (a: Pt, c: Pt, b: Pt, n = 16): Pt[] =>
  Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t; return P(u * u * a.x + 2 * u * t * c.x + t * t * b.x, u * u * a.y + 2 * u * t * c.y + t * t * b.y); });

const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 24): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return P(cx + rx * Math.cos(a), cy + ry * Math.sin(a)); });

function roundedRect(x: number, y: number, w: number, h: number, r: number): Pt[] {
  return [
    ...arc(x + w - r, y + r, r, r, -Math.PI / 2, 0, 8), ...arc(x + w - r, y + h - r, r, r, 0, Math.PI / 2, 8),
    ...arc(x + r, y + h - r, r, r, Math.PI / 2, Math.PI, 8), ...arc(x + r, y + r, r, r, Math.PI, Math.PI * 1.5, 8),
  ];
}

/** Stretch outlines so together they fill the 0–1 box exactly. */
function fit01(polys: Polys): Polys {
  const all = polys.flat();
  const x0 = Math.min(...all.map((p) => p.x)), x1 = Math.max(...all.map((p) => p.x));
  const y0 = Math.min(...all.map((p) => p.y)), y1 = Math.max(...all.map((p) => p.y));
  return polys.map((r) => r.map((p) => P((p.x - x0) / (x1 - x0 || 1), (p.y - y0) / (y1 - y0 || 1))));
}

function crescent(): Pt[] {
  // the part of circle A not covered by circle B
  const B = { x: 0.68, y: 0.4, r: 0.42 };
  const inB = (p: Pt) => Math.hypot(p.x - B.x, p.y - B.y) < B.r;
  const inA = (p: Pt) => Math.hypot(p.x - 0.5, p.y - 0.5) < 0.5;
  const a = ellipse(0.5, 0.5, 0.5, 0.5, 180), b = ellipse(B.x, B.y, B.r, B.r, 180);
  const start = a.findIndex((p, i) => !inB(p) && inB(a[(i + a.length - 1) % a.length]));
  const outer: Pt[] = [];
  for (let k = 0; k < a.length; k++) { const p = a[(start + k) % a.length]; if (inB(p)) break; outer.push(p); }
  // walk B backwards through the part inside A, from the end of the outer arc
  const end = outer[outer.length - 1];
  let j = 0, best = Infinity;
  b.forEach((p, i) => { const d = Math.hypot(p.x - end.x, p.y - end.y); if (d < best && inA(p)) { best = d; j = i; } });
  const inner: Pt[] = [];
  for (let k = 0; k < b.length; k++) { const p = b[(j - k + b.length) % b.length]; if (!inA(p)) break; inner.push(p); }
  return [...outer, ...inner];
}

const BUILD: Record<ShapeId, () => Polys> = {
  rect: () => [[P(0, 0), P(1, 0), P(1, 1), P(0, 1)]],
  rounded: () => [roundedRect(0, 0, 1, 1, 0.14)],
  circle: () => [ellipse(0.5, 0.5, 0.5, 0.5)],
  triangle: () => [[P(0.5, 0), P(1, 1), P(0, 1)]],
  rtriangle: () => [[P(0, 0), P(1, 1), P(0, 1)]],
  diamond: () => [[P(0.5, 0), P(1, 0.5), P(0.5, 1), P(0, 0.5)]],
  pentagon: () => [regular(5)],
  hexagon: () => [regular(6, true)],
  octagon: () => [regular(8, true)],
  star: () => [star(5, 0.42)],
  star6: () => [star(6, 0.55)],
  arch: () => [[P(0, 1), ...arc(0.5, 0.5, 0.5, 0.5, Math.PI, TAU, 36), P(1, 1)]],
  gothic: () => [[P(0, 1), P(0, 0.55), ...quad(P(0, 0.55), P(0.02, 0.12), P(0.5, 0)), ...quad(P(0.5, 0), P(0.98, 0.12), P(1, 0.55)), P(1, 1)]],
  tombstone: () => [[P(0, 1), P(0, 0.25), ...arc(0.5, 0.25, 0.5, 0.25, Math.PI, TAU, 30), P(1, 1)]],
  ring: () => [ellipse(0.5, 0.5, 0.5, 0.5), ellipse(0.5, 0.5, 0.32, 0.32)],
  border: () => [[P(0, 0), P(1, 0), P(1, 1), P(0, 1)], [P(0.12, 0.12), P(0.88, 0.12), P(0.88, 0.88), P(0.12, 0.88)]],
  "oval-frame": () => [[P(0, 0), P(1, 0), P(1, 1), P(0, 1)], ellipse(0.5, 0.5, 0.38, 0.4)],
  shield: () => [[P(0, 0), P(1, 0), P(1, 0.5), ...quad(P(1, 0.5), P(0.95, 0.85), P(0.5, 1)), ...quad(P(0.5, 1), P(0.05, 0.85), P(0, 0.5))]],
  heart: () => [Array.from({ length: 96 }, (_, i) => {
    const t = (i / 96) * TAU;
    return P(16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)));
  })],
  cross: () => [[P(1 / 3, 0), P(2 / 3, 0), P(2 / 3, 1 / 3), P(1, 1 / 3), P(1, 2 / 3), P(2 / 3, 2 / 3), P(2 / 3, 1), P(1 / 3, 1), P(1 / 3, 2 / 3), P(0, 2 / 3), P(0, 1 / 3), P(1 / 3, 1 / 3)]],
  arrow: () => [[P(0, 0.3), P(0.6, 0.3), P(0.6, 0), P(1, 0.5), P(0.6, 1), P(0.6, 0.7), P(0, 0.7)]],
  chevron: () => [[P(0, 0), P(0.55, 0), P(1, 0.5), P(0.55, 1), P(0, 1), P(0.45, 0.5)]],
  crescent: () => [crescent()],
  cloud: () => [[
    ...arc(0.2, 0.62, 0.2, 0.2, Math.PI / 2, Math.PI * 1.45, 14), ...arc(0.42, 0.38, 0.24, 0.26, Math.PI * 1.1, Math.PI * 1.85, 16),
    ...arc(0.7, 0.42, 0.2, 0.22, Math.PI * 1.25, Math.PI * 2, 14), ...arc(0.82, 0.66, 0.18, 0.16, -Math.PI / 2, Math.PI / 2, 14),
  ]],
  speech: () => [[...roundedRect(0, 0, 1, 0.75, 0.12).slice(0, 18), P(0.38, 0.75), P(0.15, 1), P(0.22, 0.75), ...roundedRect(0, 0, 1, 0.75, 0.12).slice(18)]],
  bolt: () => [[P(0.6, 0), P(0.1, 0.58), P(0.45, 0.58), P(0.32, 1), P(0.9, 0.38), P(0.55, 0.38), P(0.75, 0)]],
  drop: () => [[P(0.5, 0), ...quad(P(0.5, 0), P(0.95, 0.45), P(0.95, 0.65)), ...arc(0.5, 0.65, 0.45, 0.35, 0, Math.PI, 28), ...quad(P(0.05, 0.65), P(0.05, 0.45), P(0.5, 0))]],
};

export const SHAPES: { id: ShapeId; label: string; group: string }[] = [
  { id: "rect", label: "Rectangle", group: "Basic" }, { id: "rounded", label: "Rounded", group: "Basic" },
  { id: "circle", label: "Circle / oval", group: "Basic" }, { id: "triangle", label: "Triangle", group: "Basic" },
  { id: "rtriangle", label: "Corner triangle", group: "Basic" }, { id: "diamond", label: "Diamond", group: "Basic" },
  { id: "pentagon", label: "Pentagon", group: "Polygons & stars" }, { id: "hexagon", label: "Hexagon", group: "Polygons & stars" },
  { id: "octagon", label: "Octagon", group: "Polygons & stars" }, { id: "star", label: "Star", group: "Polygons & stars" },
  { id: "star6", label: "6-point star", group: "Polygons & stars" },
  { id: "arch", label: "Arch", group: "Frames & windows" }, { id: "gothic", label: "Church window", group: "Frames & windows" },
  { id: "tombstone", label: "Round top", group: "Frames & windows" }, { id: "ring", label: "Ring", group: "Frames & windows" },
  { id: "border", label: "Border only", group: "Frames & windows" }, { id: "oval-frame", label: "Oval mount", group: "Frames & windows" },
  { id: "shield", label: "Shield", group: "Frames & windows" },
  { id: "heart", label: "Heart", group: "Symbols" }, { id: "cross", label: "Cross", group: "Symbols" },
  { id: "arrow", label: "Arrow", group: "Symbols" }, { id: "chevron", label: "Chevron", group: "Symbols" },
  { id: "crescent", label: "Moon", group: "Symbols" }, { id: "cloud", label: "Cloud", group: "Symbols" },
  { id: "speech", label: "Speech bubble", group: "Symbols" }, { id: "bolt", label: "Lightning", group: "Symbols" },
  { id: "drop", label: "Drop", group: "Symbols" },
];
export const SHAPE_GROUPS = [...new Set(SHAPES.map((s) => s.group))];
export const shapeLabel = (id: string) => (id === "frame" ? "Picture frame" : SHAPES.find((s) => s.id === id)?.label ?? "Shape");

const cache = new Map<string, Polys>();
/** Outlines for a shape in its 0–1 box. "frame" (the wooden picture frame) is a rectangle. */
export function polys(id: string): Polys {
  const key = id in BUILD ? id : "rect";
  if (!cache.has(key)) cache.set(key, fit01(BUILD[key as ShapeId]()));
  return cache.get(key)!;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/** CSS clip-path for a shape filling its element. Holes use even-odd. */
export function clipCss(id: string): string | undefined {
  if (id === "rect" || id === "frame") return undefined;
  const ps = polys(id);
  const pts = ps.length === 1 ? ps[0] : ps.flatMap((r) => [...r, r[0]]).concat(ps[0][0]);
  return `polygon(evenodd, ${pts.map((p) => `${r2(p.x * 100)}% ${r2(p.y * 100)}%`).join(", ")})`;
}

/** Outlines for a surface: its hand-drawn outline if it has one, else its shape. */
export const outerPolys = (s: { kind: string; outline?: Pt[] }): Polys => (s.outline ? [s.outline] : polys(s.kind));

/** CSS clip-path for outlines (any shape, including hand-drawn ones). */
export function clipFor(s: { kind: string; outline?: Pt[] }): string | undefined {
  if (!s.outline) return clipCss(s.kind);
  return `polygon(${s.outline.map((p) => `${r2(p.x * 100)}% ${r2(p.y * 100)}%`).join(", ")})`;
}

/** SVG path data for outlines placed by a mapping function (e.g. into pixels). */
export function svgD(ps: Polys, map: (p: Pt) => Pt = (p) => p): string {
  return ps.map((r) => r.map((p, i) => { const q = map(p); return `${i ? "L" : "M"}${r2(q.x)} ${r2(q.y)}`; }).join("") + "Z").join("");
}

/** Is a 0–1 point inside the shape? */
export function insideShape(id: string, p: Pt): boolean {
  let c = false;
  for (const pts of polys(id))
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++)
      if ((pts[i].y > p.y) !== (pts[j].y > p.y) && p.x < ((pts[j].x - pts[i].x) * (p.y - pts[i].y)) / (pts[j].y - pts[i].y) + pts[i].x) c = !c;
  return c;
}
