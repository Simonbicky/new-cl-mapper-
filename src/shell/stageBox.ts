// Where the picture sits while you edit. It always keeps the shape it will be projected in, so turning the phone,
// opening a panel or resizing a window never changes what a circle looks like.
export type Area = { left: number; top: number; width: number; height: number };
export type Look = { zoom: number; x: number; y: number };
export const WHOLE: Look = { zoom: 1, x: 0.5, y: 0.5 };
export const ZOOMS = [1, 2, 3];

/** The picture's width ÷ height. A phone is used on its side whichever way it's being held, unless the show is set to tall. */
export function pictureShape(out: number, phone: boolean, projecting: boolean, tall?: boolean): number {
  if (projecting || !phone) return out;
  return tall ? Math.min(out, 1 / out) : Math.max(out, 1 / out);
}
const edge = (at: number, size: number, from: number, room: number) => (size <= room ? from + (room - size) / 2 : Math.min(from, Math.max(from + room - size, at)));
/** As big as fits in the area. Zoomed in, it runs past the edges and is centred on a point (0–1 of the picture). */
export function fitBox(a: Area, aspect: number, look: Look = WHOLE): Area {
  const w = Math.max(40, Math.min(a.width, a.height * aspect)) * look.zoom, h = w / aspect;
  return { left: edge(a.left + a.width / 2 - look.x * w, w, a.left, a.width), top: edge(a.top + a.height / 2 - look.y * h, h, a.top, a.height), width: w, height: h };
}
/** The point now in the middle, after dragging the picture by some pixels. */
export function panned(a: Area, aspect: number, look: Look, dx: number, dy: number): Look {
  const b = fitBox(a, aspect, look), to = (from: number, size: number, at: number, room: number, d: number) => (size <= room ? 0.5 : Math.min(1 - room / 2 / size, Math.max(room / 2 / size, (from + room / 2 - at - d) / size)));
  return { zoom: look.zoom, x: to(a.left, b.width, b.left, a.width, dx), y: to(a.top, b.height, b.top, a.height, dy) };
}

export type Layout = { /** The room there is for the picture. */ area: Area; /** Panel down the right-hand side, this wide. */ side: number; /** Buttons for the picked shape go here, clear of the picture, instead of above the shape. */ tools?: { x: number; y: number } };
export const SIDE_MAX = 440;
/** Phones and tablets, and a laptop with the panels put away. sheet: the top of an open panel, or null. */
export function layoutFor(vw: number, vh: number, sheet: number | null, safeTop = 0, bare = false, sideways = true): Layout {
  const upright = vh >= vw, top = safeTop + (upright && vw <= 620 && sheet === null ? 112 : 62);
  if (upright) {
    const foot = sheet !== null ? vh - sheet + 8 : bare ? 24 : 156, room = vh - foot - top; // the toolbar, and the effect arrows over it
    const row = room > 190 ? 56 : 0; // somewhere to put the shape's buttons
    const area = { left: 6, top, width: vw - 12, height: Math.max(80, room - row) };
    return { area, side: 0, ...(row ? { tools: { x: vw / 2, y: 0 } } : {}) };
  }
  if (sheet !== null && vh < 500 && sideways) { const side = Math.min(SIDE_MAX, Math.round(vw * 0.5)); return { area: { left: 8, top, width: vw - side - 16, height: vh - top - 10 }, side }; }
  if (sheet !== null) return { area: { left: 8, top, width: vw - 16, height: Math.max(80, sheet - top - 8) }, side: 0 };
  return { area: { left: 0, top: 0, width: vw, height: vh }, side: 0 };
}
/** How far the phone's own status bar comes down, when the app runs from the Home Screen. */
export const safeTop = () => (typeof document === "undefined" ? 0 : parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--safe-t")) || 0);
