import { useEffect, useRef } from "react";
import { MediaView } from "../../media/MediaPicker";
import type { Effect, FxShape, FxState, Pt } from "../../store/session";
import { uid } from "../../store/session";
import type { ModeProps } from "../types";
import { compositeFor, effectAlpha } from "./effects";
import { micBands, micLevel, micOn } from "./audio";
import { mediaUrl, getMedia } from "../../store/db";
import { offscreenVideos } from "../../media/play";
import { acquireLive, live, LIVE_ID, startLive } from "../../media/live";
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

// media inside shapes: one element per library item, kept playing
const mediaEls = new Map<string, HTMLVideoElement | HTMLImageElement | null>();
function mediaEl(id: string): HTMLVideoElement | HTMLImageElement | HTMLCanvasElement | null | undefined {
  if (id === LIVE_ID) { if (live.status === "off") { acquireLive(); startLive(); } return live.canvas; }
  if (mediaEls.has(id)) return mediaEls.get(id);
  mediaEls.set(id, null);
  Promise.all([mediaUrl(id), getMedia(id)]).then(([url, m]) => {
    if (!url || !m) return;
    if (m.kind === "video") {
      const v = Object.assign(document.createElement("video"), { src: url, muted: true, loop: true, playsInline: true, autoplay: true });
      v.setAttribute("playsinline", ""); v.play().catch(() => {}); offscreenVideos.add(v); mediaEls.set(id, v);
    } else { const im = new Image(); im.src = url; mediaEls.set(id, im); }
  });
  return null;
}

function paint(ctx: CanvasRenderingContext2D, s: FxShape, e: Effect, beat: number, index: number, W: number, H: number, level: number, bands: number[]) {
  const a = effectAlpha(e, beat, index, level);
  if (a <= 0) return;
  const b = bbox(s.points, W, H);
  ctx.save();
  path(ctx, s.points, W, H);
  ctx.clip();
  ctx.globalAlpha = a;
  ctx.globalCompositeOperation = compositeFor(e.blend);
  ctx.fillStyle = e.color;
  const t = beat * e.speed;
  if (e.id === "rainbow") {
    const g = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h), h0 = (t * 60 + index * 45) % 360;
    for (let k = 0; k <= 6; k++) g.addColorStop(k / 6, `hsl(${(h0 + k * 60) % 360} 95% 55%)`);
    ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.w, b.h);
  } else if (e.id === "scanner") {
    // two moving-head beams fanning from the bottom of the shape
    for (const side of [-1, 1]) {
      const ang = side * (0.25 + 0.45 * Math.sin(t * Math.PI * 0.5 + (side > 0 ? 1.4 : 0)));
      const ox = b.x + b.w * (side < 0 ? 0.3 : 0.7), oy = b.y + b.h, L = Math.hypot(b.w, b.h) * 1.2, sp = 0.09;
      const g = ctx.createLinearGradient(ox, oy, ox + Math.sin(ang) * L, oy - Math.cos(ang) * L);
      g.addColorStop(0, e.color); g.addColorStop(1, "transparent");
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.sin(ang - sp) * L, oy - Math.cos(ang - sp) * L); ctx.lineTo(ox + Math.sin(ang + sp) * L, oy - Math.cos(ang + sp) * L); ctx.fill();
    }
  } else if (e.id === "fire") {
    const cols = 26, cw = b.w / cols;
    for (let i = 0; i < cols; i++) {
      const fl = 0.45 + 0.35 * Math.sin(t * 5 + i * 1.7) * Math.sin(t * 3.1 + i * 0.6) + 0.2 * rnd(Math.floor(t * 10) + i);
      const h = b.h * Math.max(0.15, Math.min(1, fl * (e.react ? 0.4 + level : 1)));
      const g = ctx.createLinearGradient(0, b.y + b.h, 0, b.y + b.h - h);
      g.addColorStop(0, "#fff2b0"); g.addColorStop(0.25, "#ffb02e"); g.addColorStop(0.6, e.color); g.addColorStop(1, "transparent");
      ctx.fillStyle = g; ctx.fillRect(b.x + i * cw - cw * 0.2, b.y + b.h - h, cw * 1.4, h);
    }
  } else if (e.id === "glitch") {
    const step = Math.floor(t * 8);
    for (let i = 0; i < 9; i++) {
      if (rnd(step * 13 + i) < 0.45) continue;
      const y = b.y + rnd(step * 7 + i * 3) * b.h, hh = b.h * (0.02 + rnd(step + i * 11) * 0.08);
      ctx.fillStyle = i % 3 === 0 ? "#00e5ff" : i % 3 === 1 ? "#ff2bd6" : e.color;
      ctx.fillRect(b.x + (rnd(step * 5 + i) - 0.5) * b.w * 0.3, y, b.w * (0.4 + rnd(i + step) * 0.8), hh);
    }
  } else if (e.id === "bars") {
    const n = 16, bw = b.w / n, lv = bands.length ? bands : Array.from({ length: n }, (_, i) => 0.35 + 0.3 * Math.sin(t * 4 + i * 0.8) * Math.sin(t * 1.3 + i)); // no mic: a gentle stand-in
    for (let i = 0; i < n; i++) {
      const h = b.h * Math.max(0.03, Math.min(1, lv[i % lv.length] * 1.4));
      ctx.fillRect(b.x + i * bw + bw * 0.12, b.y + b.h - h, bw * 0.76, h);
    }
  } else if (e.id === "media") {
    const el = e.mediaId ? mediaEl(e.mediaId) : null;
    const iw = !el ? 0 : "videoWidth" in el ? el.videoWidth : "naturalWidth" in el ? el.naturalWidth : el.width, ih = !el ? 0 : "videoHeight" in el ? el.videoHeight : "naturalHeight" in el ? el.naturalHeight : el.height;
    if (el && iw && ih) { const sc = Math.max(b.w / iw, b.h / ih); ctx.drawImage(el, b.x + (b.w - iw * sc) / 2, b.y + (b.h - ih * sc) / 2, iw * sc, ih * sc); }
  } else if (e.id === "sweep") {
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
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      const ctx = c.getContext("2d")!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const { fx: f, perform: p } = live.current;
      const beat = beatAt(performance.now(), f.bpm);
      const level = micLevel(), bands = micOn() ? micBands(16) : [];
      f.shapes.forEach((s, i) => s.effects.forEach((e) => paint(ctx, s, e, beat, i, W, H, level, bands)));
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
