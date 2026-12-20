import { useEffect, useRef } from "react";
import { MediaView } from "../../media/MediaPicker";
import type { Effect, FxShape, FxState, Pt } from "../../store/session";
import { uid } from "../../store/session";
import type { ModeProps } from "../types";
import { effectAlpha } from "./effects";
import { beatAt } from "./tempo";

const SNAP_PX = 18;

function path(ctx: CanvasRenderingContext2D, pts: Pt[], W: number, H: number) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x * W, p.y * H) : ctx.moveTo(p.x * W, p.y * H)));
  ctx.closePath();
}
const bbox = (pts: Pt[], W: number, H: number) => {
  const xs = pts.map((p) => p.x * W), ys = pts.map((p) => p.y * H);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};
// cheap repeatable noise for sparkle positions
const rnd = (n: number) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

function paint(ctx: CanvasRenderingContext2D, s: FxShape, e: Effect, beat: number, index: number, W: number, H: number) {
  const a = effectAlpha(e, beat, index);
  if (a <= 0) return;
  const b = bbox(s.points, W, H);
  ctx.save();
  path(ctx, s.points, W, H);
  ctx.clip();
  ctx.globalAlpha = a;
  ctx.fillStyle = e.color;
  if (e.id === "sweep") {
    const t = (beat * e.speed * 0.5) % 1, cx = b.x - b.w * 0.3 + t * b.w * 1.6, bw = b.w * 0.3;
    const g = ctx.createLinearGradient(cx - bw, 0, cx + bw, 0);
    g.addColorStop(0, "transparent"); g.addColorStop(0.5, e.color); g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.fillRect(b.x, b.y, b.w, b.h);
  } else if (e.id === "sparkle") {
    const frame = Math.floor(beat * e.speed * 8);
    const n = Math.max(12, Math.round((b.w * b.h) / 900));
    for (let i = 0; i < n; i++) {
      const tw = rnd(frame * 31 + i);
      if (tw < 0.5) continue;
      ctx.globalAlpha = a * (tw - 0.5) * 2;
      ctx.beginPath();
      ctx.arc(b.x + rnd(i * 7.1) * b.w, b.y + rnd(i * 3.7 + 1) * b.h, 1.5 + tw * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (e.id === "text") {
    const size = Math.max(14, Math.min(b.h * 0.34, b.w * 0.16));
    ctx.font = `800 ${size}px -apple-system, system-ui, sans-serif`;
    ctx.textBaseline = "middle";
    const tw = ctx.measureText(e.text || "").width;
    const t = (beat * e.speed * 0.25) % 1;
    ctx.shadowColor = e.color; ctx.shadowBlur = size * 0.3;
    ctx.fillText(e.text || "", b.x + b.w - t * (b.w + tw), b.y + b.h / 2);
  } else {
    ctx.fillRect(b.x, b.y, b.w, b.h);
  }
  ctx.restore();
}

export function FxStage({ session, update, perform, setFocusRight }: ModeProps) {
  const fx = session.fx;
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ fx, perform });
  live.current = { fx, perform };
  const drag = useRef<{ kind: "pt" | "move" | "rect"; id?: string; i?: number; start: Pt; orig: Pt[] } | null>(null);
  const set = (p: Partial<FxState>) => update({ fx: { ...live.current.fx, ...p } });
  const editing = !perform;
  const sel = fx.shapes.find((s) => s.id === fx.sel);

  useEffect(() => setFocusRight(!!sel && sel.points.reduce((a, p) => a + p.x, 0) / sel.points.length > 0.6), [sel?.id, sel?.points]);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const c = canvas.current, w = wrap.current;
      if (!c || !w) return;
      const dpr = Math.min(2, devicePixelRatio || 1), W = w.clientWidth, H = w.clientHeight;
      if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      const ctx = c.getContext("2d")!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const { fx: f, perform: p } = live.current;
      const beat = beatAt(performance.now(), f.bpm);
      ctx.globalCompositeOperation = "screen";
      f.shapes.forEach((s, i) => s.effects.forEach((e) => paint(ctx, s, e, beat, i, W, H)));
      ctx.globalCompositeOperation = "source-over";
      if (p) return;
      for (const s of f.shapes) {
        path(ctx, s.points, W, H);
        ctx.lineWidth = s.id === f.sel ? 2 : 1;
        ctx.setLineDash(s.id === f.sel ? [6, 5] : [3, 4]);
        ctx.strokeStyle = s.id === f.sel ? "#f5b04c" : "rgba(255,255,255,0.35)";
        ctx.stroke();
      }
      ctx.setLineDash([]);
      if (f.draft?.length) {
        ctx.beginPath();
        f.draft.forEach((pt, i) => (i ? ctx.lineTo(pt.x * W, pt.y * H) : ctx.moveTo(pt.x * W, pt.y * H)));
        ctx.strokeStyle = "#f5b04c"; ctx.lineWidth = 2; ctx.stroke();
        f.draft.forEach((pt, i) => { ctx.beginPath(); ctx.arc(pt.x * W, pt.y * H, i === 0 ? 10 : 6, 0, 7); ctx.fillStyle = i === 0 ? "#f5b04c" : "#07080a"; ctx.fill(); ctx.strokeStyle = "#f5b04c"; ctx.stroke(); });
      }
      const sl = f.shapes.find((s) => s.id === f.sel);
      sl?.points.forEach((pt) => { ctx.beginPath(); ctx.arc(pt.x * W, pt.y * H, 9, 0, 7); ctx.fillStyle = "#07080a"; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = "#f5b04c"; ctx.stroke(); });
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, []);

  const frac = (e: React.PointerEvent): Pt => {
    const r = wrap.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const px = (a: Pt, b: Pt) => { const r = wrap.current!.getBoundingClientRect(); return Math.hypot((a.x - b.x) * r.width, (a.y - b.y) * r.height); };
  /** Snap to the nearest corner of another shape, so shapes sit flush against each other. */
  const snap = (p: Pt, skip?: string): Pt => {
    let best = p, d = SNAP_PX;
    for (const s of live.current.fx.shapes) if (s.id !== skip) for (const q of s.points) { const dd = px(p, q); if (dd < d) { d = dd; best = q; } }
    return best;
  };
  const inside = (p: Pt, pts: Pt[]) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++)
      if ((pts[i].y > p.y) !== (pts[j].y > p.y) && p.x < ((pts[j].x - pts[i].x) * (p.y - pts[i].y)) / (pts[j].y - pts[i].y) + pts[i].x) c = !c;
    return c;
  };

  const down = (e: React.PointerEvent) => {
    if (!editing) return;
    wrap.current!.setPointerCapture(e.pointerId);
    const p = frac(e), f = live.current.fx;
    if (f.tool === "draw") {
      const d = f.draft ?? [];
      if (d.length >= 3 && px(p, d[0]) < 22) return finish(d);
      return set({ draft: [...d, snap(p)] });
    }
    if (f.tool === "rect") { drag.current = { kind: "rect", start: snap(p), orig: [] }; return; }
    if (sel) {
      const i = sel.points.findIndex((q) => px(p, q) < 22);
      if (i >= 0) { drag.current = { kind: "pt", id: sel.id, i, start: p, orig: sel.points }; return; }
    }
    const hit = [...f.shapes].reverse().find((s) => inside(p, s.points));
    set({ sel: hit?.id });
    if (hit) drag.current = { kind: "move", id: hit.id, start: p, orig: hit.points };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const p = frac(e), f = live.current.fx;
    if (d.kind === "rect") return set({ draft: [d.start, { x: p.x, y: d.start.y }, p, { x: d.start.x, y: p.y }] });
    const pts = d.kind === "pt" ? d.orig.map((q, i) => (i === d.i ? snap(p, d.id) : q)) : d.orig.map((q) => ({ x: q.x + p.x - d.start.x, y: q.y + p.y - d.start.y }));
    set({ shapes: f.shapes.map((s) => (s.id === d.id ? { ...s, points: pts } : s)) });
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current; drag.current = null;
    if (d?.kind === "rect") {
      const p = snap(frac(e));
      if (px(p, d.start) > 20) finish([d.start, { x: p.x, y: d.start.y }, p, { x: d.start.x, y: p.y }]);
      else set({ draft: undefined });
    }
  };
  const finish = (points: Pt[]) => {
    const s: FxShape = { id: uid(), points, effects: [{ id: "wash", color: "#f5b04c", speed: 1, intensity: 0.6 }] };
    set({ shapes: [...live.current.fx.shapes, s], sel: s.id, draft: undefined, tool: "select" });
  };

  return (
    <div ref={wrap} className="stage fx-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {fx.backdropId && <MediaView id={fx.backdropId} fit="fill" className="fx-backdrop" />}
      <canvas ref={canvas} className="fx-canvas" />
      {editing && fx.tool === "draw" && <div className="view-tag">Tap to add points · tap the first point to close</div>}
      {editing && fx.tool === "rect" && <div className="view-tag">Drag to draw a rectangle</div>}
      {editing && !fx.backdropId && !fx.shapes.length && !fx.tool && <div className="empty-hint">Live FX<small>Add a stage photo, then draw shapes over the band</small></div>}
    </div>
  );
}
