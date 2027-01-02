import { useEffect, useRef, useState } from "react";
import { follower, peopleIn, sizeOf, stencil, tapIn, touchedIn, type Mask } from "../../media/front";
import type { FramesState, Pt } from "../../store/session";

type Bg = NonNullable<FramesState["bg"]>;
const SORRY = "The part that finds people didn't load. It needs the internet the first time.";

/** The band, back in front of the projection: whoever is in the backdrop picture, cut out and drawn again over the shapes. */
export function FrontLayer({ bg, W, H, mirror, tapping, onTap, toast }: { bg: Bg; W: number; H: number; mirror: boolean; /** Waiting for a tap on something else to bring forward. */ tapping: boolean; onTap: (p: Pt) => void; toast: (m: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), cutter = useRef(document.createElement("canvas")), seen = useRef<{ people: Mask | null; taps: Mask | null }>({ people: null, taps: null });
  const [busy, setBusy] = useState<string | null>(null), taps = bg.taps ?? [], key = `${bg.kind}:${bg.photoId ?? ""}`, tapKey = JSON.stringify(taps);
  const source = () => { const s = ref.current?.parentElement?.querySelector<HTMLVideoElement | HTMLImageElement>(":scope > .map-bg video, :scope > .map-bg img"); return s && sizeOf(s).w > 0 ? s : null; };
  const draw = () => {
    const c = ref.current, s = source(), cut = cutter.current; if (!c || !s) return;
    const z = sizeOf(s), k = Math.min(1, 1600 / Math.max(z.w, z.h)), w = Math.round(z.w * k), h = Math.round(z.h * k), x = c.getContext("2d")!;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } else x.clearRect(0, 0, w, h);
    if (cut.width < 2) return;
    x.drawImage(cut, 0, 0, w, h); x.globalCompositeOperation = "source-in"; x.drawImage(s, 0, 0, w, h); x.globalCompositeOperation = "source-over";
  };
  // people
  useEffect(() => {
    let over = false, raf = 0, wait = 0; seen.current = { people: null, taps: null }; stencil([], cutter.current);
    const begin = async () => {
      const s = source(); if (!s) { wait = window.setTimeout(begin, 200); return; } // the picture is still loading
      try {
        if (s instanceof HTMLImageElement) {
          setBusy("Finding people…");
          const m = await peopleIn(s, (f) => !over && setBusy(`Finding people… ${Math.round(f * 100)}%`), () => over); if (over) return;
          seen.current.people = m; stencil([m, seen.current.taps], cutter.current); setBusy(null); draw();
          if (m && !m.a.some((v) => v > 0.7)) toast("Couldn't see anyone in that picture. Tap Bring something forward to pick things yourself.");
        } else {
          setBusy("Finding people…"); const look = await follower(); if (over) return; setBusy(null); let last = 0;
          const loop = () => { if (over) return; raf = requestAnimationFrame(loop); const now = performance.now(), v = source(); if (!v || now - last < 60) return; last = now; try { seen.current.people = look(v); } catch { return; } stencil([seen.current.people, seen.current.taps], cutter.current); draw(); }; loop();
        }
      } catch { if (!over) { setBusy(null); toast(SORRY); } }
    };
    begin(); return () => { over = true; cancelAnimationFrame(raf); clearTimeout(wait); };
  }, [key]);
  // and anything tapped
  useEffect(() => {
    let over = false, wait = 0; if (!taps.length) { seen.current.taps = null; stencil([seen.current.people], cutter.current); draw(); return; }
    const begin = async () => { const s = source(); if (!s) { wait = window.setTimeout(begin, 200); return; } setBusy("Cutting it out…"); try { const m = await touchedIn(s, taps); if (over) return; seen.current.taps = m; stencil([seen.current.people, m], cutter.current); draw(); } catch { if (!over) toast(SORRY); } if (!over) setBusy(null); };
    begin(); return () => { over = true; clearTimeout(wait); };
  }, [key, tapKey]);
  const tap = (e: React.PointerEvent) => {
    e.stopPropagation(); const s = source(), r = e.currentTarget.getBoundingClientRect(); if (!s || busy) return;
    const z = sizeOf(s), p = tapIn({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }, W, H, z.w, z.h, bg.fit ?? "fill", mirror); if (p) onTap(p);
  };
  return <>
    <canvas ref={ref} className="front-layer" style={{ objectFit: bg.fit === "fit" ? "contain" : "cover", transform: mirror ? "scaleX(-1)" : undefined, filter: bg.dim ? `brightness(${1 - bg.dim * 0.85})` : undefined }} />
    {tapping && <div className="front-tap" onPointerDown={tap} />}
    {busy && <div className="view-tag working">{busy}</div>}
  </>;
}
