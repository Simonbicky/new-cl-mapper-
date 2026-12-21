import { useEffect, useRef } from "react";
import { MediaView } from "../../media/MediaPicker";
import type { ColourFill, Content, Effect, Pt, ShapeId } from "../../store/session";
import { micBands, micLevel, micOn } from "../fx/audio";
import { paint } from "../fx/paint";
import { beatAt } from "../fx/tempo";
import { polys } from "./shapes";

export const colourCss = (c: ColourFill) =>
  c.style === "linear" ? `linear-gradient(${c.angle}deg, ${c.a}, ${c.b})` : c.style === "radial" ? `radial-gradient(circle, ${c.a}, ${c.b})` : c.a;

export const defaultColour = (): ColourFill => ({ style: "solid", a: "#f5b04c", b: "#8e4ec6", angle: 135 });

// read the mic once per frame, however many shapes are animating
let audio = { at: -1, level: 1, bands: [] as number[] };
function frameAudio(now: number) {
  if (now - audio.at > 8) audio = { at: now, level: micLevel(), bands: micOn() ? micBands(16) : [] };
  return audio;
}

/** A canvas that plays a stack of effects inside a shape, in time with the FX tempo. */
export function EffectCanvas({ effects, shape, bpm, index, outline }: { effects: Effect[]; shape: string; bpm: number; index: number; outline?: Pt[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef({ effects, shape, bpm, index, outline });
  live.current = { effects, shape, bpm, index, outline };
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const c = ref.current;
      if (!c) return;
      const W = c.clientWidth, H = c.clientHeight;
      if (!W || !H) return;
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      const ctx = c.getContext("2d")!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const now = performance.now(), { level, bands } = frameAudio(now), L = live.current;
      const beat = beatAt(now, L.bpm), pts = L.outline ?? polys(L.shape)[0];
      for (const e of L.effects) paint(ctx, { points: pts }, e, beat, L.index, W, H, level, bands);
      ctx.globalCompositeOperation = "source-over";
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="fx-fill" />;
}

/** What a shape or window shows. */
export function ContentView({ content, shape, bpm, index, editing, label, outline }: {
  content: Content; shape: ShapeId | "frame"; bpm: number; index: number; editing: boolean; label: string; outline?: Pt[];
}) {
  if (content.kind === "colour") return <div className="fill-abs" style={{ background: colourCss(content.colour ?? defaultColour()) }} />;
  if (content.kind === "effects") return content.effects?.length
    ? <EffectCanvas effects={content.effects} shape={shape} bpm={bpm} index={index} outline={outline} />
    : editing ? <div className="surface-empty">{label}<small>Pick an effect in the panel</small></div> : null;
  if (content.kind === "none") return null;
  return content.mediaId ? <MediaView id={content.mediaId} fit={content.fit ?? "fill"} />
    : editing ? <div className="surface-empty">{label}<small>Add media in the panel</small></div> : null;
}
