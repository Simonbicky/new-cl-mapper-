// The laptop layout: controls stay open down the left and along the bottom, with the picture top right.
import { useEffect, useState } from "react";
import { useOutAspect } from "../live/projector";

export const LEFT = 392, GAP = 10, BAR = 60;
export const bottomH = (vh: number) => Math.round(Math.min(300, Math.max(214, vh * 0.3)));
export const SLIM = 60;
/** Only where there's room for it all. A phone, even on its side, is never tall and wide enough. */
export const deskFits = (w: number, h: number) => w >= 1000 && h >= 600;
/** The picture's place: its true shape, as big as fits. Other parts of the app fill the space instead. */
export function pictureBox(vw: number, vh: number, aspect: number | null, bottom = bottomH(vh)) {
  const x = LEFT + GAP, y = BAR, w = vw - x - GAP, h = vh - BAR - bottom - GAP;
  if (!aspect) return { left: x, top: y, width: w, height: h };
  const pw = Math.min(w, h * aspect), ph = pw / aspect;
  return { left: x + (w - pw) / 2, top: y + (h - ph) / 2, width: pw, height: ph };
}
/** On an upright phone with a page open: the whole picture, the way round it'll be projected, in the space above the panel. */
export function phoneBox(vw: number, vh: number, sheet: number, aspect: number) { const a = Math.max(aspect, 1 / aspect), top = 62, room = Math.max(80, sheet - top - 10), w = Math.min(vw - 12, room * a), h = w / a; return { left: (vw - w) / 2, top: top + (room - h) / 2, width: w, height: h }; }
const KEY = "tfdemo-desk";
export function useDesk() {
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight }), [want, setWant] = useState(() => localStorage.getItem(KEY) !== "0"), aspect = useOutAspect();
  useEffect(() => { const f = () => setSize({ w: window.innerWidth, h: window.innerHeight }); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  const fits = deskFits(size.w, size.h);
  return { fits, on: fits && want, set: (v: boolean) => { localStorage.setItem(KEY, v ? "1" : "0"); setWant(v); }, box: (trueShape: boolean, slim: boolean) => pictureBox(size.w, size.h, trueShape ? aspect : null, slim ? SLIM : undefined) };
}
