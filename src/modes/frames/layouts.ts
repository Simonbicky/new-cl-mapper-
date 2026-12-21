// Multi-window frames: one mapped shape holding several windows, each with its own picture.
import { uid, type Cell, type Content, type ShapeId, type Surface } from "../../store/session";

type Box = { x: number; y: number; w: number; h: number; shape?: ShapeId };

function grid(cols: number, rows: number, m: number, g: number, shape: ShapeId = "rect"): Box[] {
  const w = (1 - 2 * m - (cols - 1) * g) / cols, h = (1 - 2 * m - (rows - 1) * g) / rows;
  const out: Box[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: m + c * (w + g), y: m + r * (h + g), w, h, shape });
  return out;
}

export const LAYOUTS: { id: string; label: string; cells: (m: number, g: number) => Box[] }[] = [
  { id: "single", label: "Single", cells: () => [] },
  { id: "mount", label: "Window in mount", cells: (m) => [{ x: m + 0.08, y: m + 0.08, w: 1 - 2 * (m + 0.08), h: 1 - 2 * (m + 0.08) }] },
  { id: "oval-mount", label: "Oval in mount", cells: (m) => [{ x: m + 0.08, y: m + 0.08, w: 1 - 2 * (m + 0.08), h: 1 - 2 * (m + 0.08), shape: "circle" }] },
  { id: "2-across", label: "2 across", cells: (m, g) => grid(2, 1, m, g) },
  { id: "2-stack", label: "2 stacked", cells: (m, g) => grid(1, 2, m, g) },
  { id: "3-across", label: "3 across", cells: (m, g) => grid(3, 1, m, g) },
  { id: "3-stack", label: "3 stacked", cells: (m, g) => grid(1, 3, m, g) },
  { id: "2x2", label: "2 × 2", cells: (m, g) => grid(2, 2, m, g) },
  { id: "2x3", label: "2 × 3", cells: (m, g) => grid(2, 3, m, g) },
  { id: "3x3", label: "3 × 3", cells: (m, g) => grid(3, 3, m, g) },
  { id: "big-left", label: "1 big + 2", cells: (m, g) => {
    const bw = (1 - 2 * m - g) * 0.62, sw = 1 - 2 * m - g - bw, sh = (1 - 2 * m - g) / 2;
    return [{ x: m, y: m, w: bw, h: 1 - 2 * m }, { x: m + bw + g, y: m, w: sw, h: sh }, { x: m + bw + g, y: m + sh + g, w: sw, h: sh }];
  } },
  { id: "big-top", label: "1 big + 3", cells: (m, g) => {
    const bh = (1 - 2 * m - g) * 0.62, sh = 1 - 2 * m - g - bh, sw = (1 - 2 * m - 2 * g) / 3;
    return [{ x: m, y: m, w: 1 - 2 * m, h: bh }, ...[0, 1, 2].map((i) => ({ x: m + i * (sw + g), y: m + bh + g, w: sw, h: sh }))];
  } },
  { id: "ovals-2", label: "2 ovals", cells: (m, g) => grid(2, 1, m, g, "circle") },
  { id: "circles-4", label: "4 circles", cells: (m, g) => grid(2, 2, m, g, "circle") },
  { id: "arches-3", label: "3 arches", cells: (m, g) => grid(3, 1, m, g, "arch") },
  { id: "church-3", label: "Church triptych", cells: (m, g) => {
    const w = (1 - 2 * m - 2 * g) / 3;
    return [{ x: m, y: m + 0.15, w, h: 1 - 2 * m - 0.15, shape: "gothic" }, { x: m + w + g, y: m, w, h: 1 - 2 * m, shape: "gothic" }, { x: m + 2 * (w + g), y: m + 0.15, w, h: 1 - 2 * m - 0.15, shape: "gothic" }];
  } },
  { id: "collage", label: "Collage", cells: (m, g) => {
    const W = 1 - 2 * m, H = 1 - 2 * m, a = W * 0.3, c = W * 0.3, b = W - a - c - 2 * g, h2 = (H - g) / 2;
    return [
      { x: m, y: m, w: a, h: H }, { x: m + a + g, y: m, w: b, h: h2, shape: "circle" }, { x: m + a + g, y: m + h2 + g, w: b, h: h2 },
      { x: m + a + b + 2 * g, y: m, w: c, h: h2 * 1.3 }, { x: m + a + b + 2 * g, y: m + h2 * 1.3 + g, w: c, h: H - h2 * 1.3 - g, shape: "rounded" },
    ];
  } },
];

export const emptyContent = (): Content => ({ kind: "media", fit: "fill" });

/** What the whole shape shows, reading older saves that only had mediaId. */
export const surfaceContent = (s: Surface): Content => s.content ?? { kind: "media", mediaId: s.mediaId, fit: s.fit };

/** Change a surface's window layout, keeping each window's picture by position. */
export function applyLayout(s: Surface, id: string, margin = s.margin ?? 0.05, gap = s.gap ?? 0.04): Surface {
  const L = LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0];
  const boxes = L.cells(margin, gap);
  if (!boxes.length) {
    // back to one picture: keep the first window's content
    const first = s.cells?.[0]?.content;
    return { ...s, layout: undefined, cells: undefined, margin, gap, content: first ?? surfaceContent(s) };
  }
  const old = s.cells ?? [];
  const keepShapes = s.layout === id; // same layout: only margin/gap moved, so keep shapes the user picked
  const cells: Cell[] = boxes.map((b, i) => ({
    id: old[i]?.id ?? uid(), x: b.x, y: b.y, w: b.w, h: b.h,
    shape: keepShapes && old[i] ? old[i].shape : b.shape ?? "rect",
    content: old[i]?.content ?? (i === 0 && !old.length ? surfaceContent(s) : emptyContent()),
  }));
  return { ...s, layout: id, margin, gap, cells, mat: s.mat ?? "#111111" };
}
