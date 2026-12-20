import { useEffect, useRef, useState } from "react";
import { MediaView } from "../../media/MediaPicker";
import type { FramesState, Pt, Quad, Surface } from "../../store/session";
import type { ModeProps } from "../types";
import { homography, matrix3d } from "./homography";

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp01 = (v: number) => Math.min(1.2, Math.max(-0.2, v)); // a little past the edge is allowed for overscan

function useStageSize(ref: React.RefObject<HTMLDivElement | null>) {
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return size;
}

export function TestPattern({ name }: { name: string }) {
  return (
    <div className="testpat">
      <span>{name}</span>
    </div>
  );
}

function SurfaceView({ s, W, H, test, editing, selected, onDown }: {
  s: Surface; W: number; H: number; test: boolean; editing: boolean; selected: boolean; onDown: (e: React.PointerEvent) => void;
}) {
  const px = s.corners.map((c) => ({ x: c.x * W, y: c.y * H })) as Quad;
  const bw = Math.max(20, (dist(px[0], px[1]) + dist(px[3], px[2])) / 2);
  const bh = Math.max(20, (dist(px[0], px[3]) + dist(px[1], px[2])) / 2);
  const h = homography([{ x: 0, y: 0 }, { x: bw, y: 0 }, { x: bw, y: bh }, { x: 0, y: bh }], px);
  if (!h) return null; // folded shape: skip drawing rather than blank the whole stage
  const clip = s.kind === "circle" ? "ellipse(50% 50% at 50% 50%)" : s.kind === "triangle" ? "polygon(50% 0, 100% 100%, 0 100%)" : undefined;
  return (
    <div className={`surface ${s.kind} ${selected ? "sel" : ""}`} onPointerDown={onDown}
      style={{ width: bw, height: bh, transform: matrix3d(h), opacity: s.opacity, mixBlendMode: s.blend, clipPath: clip, WebkitClipPath: clip, filter: s.brightness !== 1 ? `brightness(${s.brightness})` : undefined }}>
      <div className="surface-inner">
        {test ? <TestPattern name={s.name} /> : s.mediaId ? <MediaView id={s.mediaId} fit={s.fit} /> : editing && <div className="surface-empty">{s.name}<small>Add media in the panel</small></div>}
      </div>
    </div>
  );
}

export function FramesStage({ session, update, perform, setFocusRight }: ModeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { w: W, h: H } = useStageSize(ref);
  const f = session.frames;
  const set = (p: Partial<FramesState>) => update({ frames: { ...session.frames, ...p } });
  const drag = useRef<{ id: string; corner: number | null; start: Pt; orig: Quad } | null>(null);
  const editing = !perform;
  const sel = editing ? f.surfaces.find((s) => s.id === f.sel) : undefined;

  useEffect(() => {
    if (!sel) return setFocusRight(false);
    setFocusRight(sel.corners.reduce((a, c) => a + c.x, 0) / 4 > 0.6);
  }, [sel?.corners, sel?.id]);

  const toFrac = (e: React.PointerEvent): Pt => {
    const r = ref.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const begin = (e: React.PointerEvent, s: Surface, corner: number | null) => {
    if (!editing) return;
    e.stopPropagation();
    ref.current!.setPointerCapture(e.pointerId);
    drag.current = { id: s.id, corner, start: toFrac(e), orig: s.corners };
    if (f.sel !== s.id || (corner !== null && f.selCorner !== corner)) set({ sel: s.id, selCorner: corner ?? f.selCorner });
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const s = f.surfaces.find((x) => x.id === d.id);
    if (!s || s.locked) return;
    const p = toFrac(e), dx = p.x - d.start.x, dy = p.y - d.start.y;
    const corners = d.orig.map((c, i) => (d.corner === null || d.corner === i ? { x: clamp01(c.x + dx), y: clamp01(c.y + dy) } : c)) as Quad;
    set({ surfaces: f.surfaces.map((x) => (x.id === d.id ? { ...x, corners } : x)) });
  };
  const end = () => { drag.current = null; };

  return (
    <div ref={ref} className="stage frames-stage" onPointerMove={move} onPointerUp={end} onPointerCancel={end}
      onPointerDown={() => editing && f.sel && set({ sel: undefined })}>
      {f.surfaces.map((s) => (
        <SurfaceView key={s.id} s={s} W={W} H={H} test={f.test} editing={editing} selected={s.id === sel?.id} onDown={(e) => begin(e, s, null)} />
      ))}
      {f.blackout && <div className="blackout" />}
      {sel && !f.blackout && (
        <svg className="handles" width={W} height={H}>
          <polygon points={sel.corners.map((c) => `${c.x * W},${c.y * H}`).join(" ")} />
          {sel.corners.map((c, i) => (
            <g key={i} onPointerDown={(e) => begin(e, sel, i)} className={i === f.selCorner ? "on" : ""}>
              <circle cx={c.x * W} cy={c.y * H} r={22} className="hit" />
              <circle cx={c.x * W} cy={c.y * H} r={9} className="dot" />
            </g>
          ))}
        </svg>
      )}
      {editing && f.surfaces.length === 0 && (
        <div className="empty-hint">Blank stage<small>Open the controls and tap a shape to add it</small></div>
      )}
    </div>
  );
}
