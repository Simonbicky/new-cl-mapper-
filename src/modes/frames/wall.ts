// How big the projected picture really is on the wall, measured once with a tape. Without it a real
// frame size can only set a shape's proportions; with it, a 6×4 frame comes out 6×4.
import { pictureSize } from "../../live/projector";
/** The whole picture in cm, and the screen shape (width ÷ height) it was measured with. */
export type Wall = { across: number; down: number; aspect: number };
/** The two lines shown for measuring, as 0–1 of the picture. */
export const LINE_A = { from: 0.1, to: 0.9 }, LINE_B = { from: 0.2, to: 0.8 };

export const wallFromLines = (a: number, b: number, W: number, H: number): Wall => ({ across: a / (LINE_A.to - LINE_A.from), down: b / (LINE_B.to - LINE_B.from), aspect: W / H });
/** Still good for this screen? Turning the phone or resizing the window changes what the projector shows. */
export const wallFits = (w: Wall, W: number, H: number) => Math.abs(w.aspect / (W / H) - 1) < 0.03;

const KEY = "tf-wall";
export const saveWall = (w: Wall) => { try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* storage full or off: measure again next time */ } };
export function loadWall(): Wall | undefined {
  try { const w = JSON.parse(localStorage.getItem(KEY) || "null"); return w?.across > 0 && w?.down > 0 && w?.aspect > 0 ? w : undefined; } catch { return undefined; }
}
/** The saved measurement, if it fits the screen as it is now. */
export const currentWall = () => { const w = loadWall(); return w && wallFits(w, pictureSize().W, pictureSize().H) ? w : undefined; };
