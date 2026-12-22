import { mode as sceneMode } from "../scene";
import { loadSavedScenes, resolveBgScene } from "./background";
import { selToolsPos } from "./selTools";
import { useEffect, useRef, useState } from "react";
import type { FramesState, Mask, Pt, Quad, Surface } from "../../store/session";
import type { ModeProps } from "../types";
import { ContentView } from "./Content";
import { apply, homography, matrix3d } from "./homography";
import { surfaceContent } from "./layouts";
import { makeMask, maskImage, maskPx, moveMask, needsMask } from "./masks";
import { clipCss, clipFor, insideShape } from "./shapes";
import { snapMove, snapPoint, type Guides } from "./snapping";
import { MeshSurface } from "./MeshSurface";
import { meshCorners, meshOutline } from "./mesh";
import { drawnSurface, duplicate } from "./model";
import { MediaView } from "../../media/MediaPicker";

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

/** How a surface's own flat box maps onto the stage, both ways. */
export function geom(s: Surface, W: number, H: number) {
  const px = s.corners.map((c) => ({ x: c.x * W, y: c.y * H })) as Quad;
  const bw = Math.max(20, (dist(px[0], px[1]) + dist(px[3], px[2])) / 2);
  const bh = Math.max(20, (dist(px[0], px[3]) + dist(px[1], px[2])) / 2);
  const box: Quad = [{ x: 0, y: 0 }, { x: bw, y: 0 }, { x: bw, y: bh }, { x: 0, y: bh }];
  const h = homography(box, px), inv = homography(px, box);
  /** 0–1 of the surface box → stage pixels */
  const out = (p: Pt) => apply(h!, { x: p.x * bw, y: p.y * bh });
  /** stage pixels → 0–1 of the surface box */
  const back = (p: Pt) => { const q = apply(inv!, p); return { x: q.x / bw, y: q.y / bh }; };
  return { bw, bh, h, inv, out, back };
}

export function TestPattern({ name }: { name: string }) {
  return (
    <div className="testpat">
      <span>{name}</span>
    </div>
  );
}

function SurfaceView({ s, W, H, test, editing, selected, selCell, bpm, onDown }: {
  s: Surface; W: number; H: number; test: boolean; editing: boolean; selected: boolean; selCell?: string; bpm: number; onDown: (e: React.PointerEvent) => void;
}) {
  if (s.mesh) return (
    <>
      <MeshSurface s={s} test={test} bpm={bpm} />
      <svg className="mesh-hit" width={W} height={H}><polygon points={meshOutline(s.mesh).map((p) => `${p.x * W},${p.y * H}`).join(" ")} onPointerDown={onDown} /></svg>
    </>
  );
  const g = geom(s, W, H);
  if (!g.h) return null; // folded shape: skip drawing rather than blank the whole stage
  const { bw, bh } = g;
  const mask = maskImage(s, bw, bh);
  const clip = needsMask(s) ? undefined : clipFor(s);
  return (
    <div className={`surface ${s.kind === "frame" ? "frame" : ""} ${selected ? "sel" : ""}`} onPointerDown={onDown}
      style={{
        width: bw, height: bh, transform: matrix3d(g.h), opacity: s.opacity, mixBlendMode: s.blend, clipPath: clip, WebkitClipPath: clip,
        maskImage: mask, WebkitMaskImage: mask, maskSize: "100% 100%", WebkitMaskSize: "100% 100%", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat",
        filter: s.brightness !== 1 ? `brightness(${s.brightness})` : undefined,
      }}>
      <div className="surface-inner" style={s.cells ? { background: s.mat === "none" ? "transparent" : s.mat ?? "#111" } : undefined}>
        {test ? <TestPattern name={s.name} /> : s.cells ? (
          <>
            {s.cells.map((c, i) => {
              const cc = clipCss(c.shape);
              return (
                <div key={c.id} className="cell" style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: `${c.w * 100}%`, height: `${c.h * 100}%`, clipPath: cc, WebkitClipPath: cc }}>
                  <ContentView content={c.content} shape={c.shape} bpm={bpm} index={i} editing={editing} label={`Window ${i + 1}`} />
                </div>
              );
            })}
            {editing && selected && s.cells.filter((c) => c.id === selCell).map((c) => (
              <div key="sel" className="cell-sel" style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: `${c.w * 100}%`, height: `${c.h * 100}%` }} />
            ))}
          </>
        ) : <ContentView content={surfaceContent(s)} shape={s.kind} bpm={bpm} index={0} editing={editing} label={s.name} outline={s.outline} />}
      </div>
    </div>
  );
}

type Drag =
  | { kind: "surface"; id: string; corner: number | null; start: Pt; orig: Quad }
  | { kind: "mask-move"; id: string; start: Pt; orig: Mask }
  | { kind: "mask-size"; id: string; orig: Mask }
  | { kind: "mask-pt"; id: string; i: number; orig: Mask }
  | { kind: "mesh-pt"; id: string; i: number; start: Pt; orig: Pt };

const VIEW_N = { audience: 1, front: 2, top: 3, side: 4 } as const;
/** The Scene tab's 3D renderer, drawn behind the shapes with a fixed camera and no touch. */
function SceneBackdrop({ props }: { props: ModeProps }) {
  const bg = props.session.frames.bg!;
  const view = bg.view ?? "audience";
  const scene = { ...resolveBgScene(bg.scene ?? "mine", props.session, loadSavedScenes()), sel: undefined, add: undefined, cam: { view, n: VIEW_N[view] } };
  const noop = () => {};
  return <div className="map-bg">{<sceneMode.Stage {...props} session={{ ...props.session, scene }} update={noop} perform setFocusRight={noop} />}</div>;
}

export function FramesStage(props: ModeProps) {
  const { session, update, perform, setFocusRight } = props;
  const ref = useRef<HTMLDivElement>(null);
  const { w: W, h: H } = useStageSize(ref);
  const f = session.frames;
  const set = (p: Partial<FramesState>) => update({ frames: { ...session.frames, ...p } });
  const drag = useRef<Drag | null>(null);
  const [guides, setGuides] = useState<Guides | null>(null);
  const snapOn = session.snap !== false;
  const editing = !perform;
  const sel = editing ? f.surfaces.find((s) => s.id === f.sel) : undefined;
  const selMask = sel?.masks?.find((m) => m.id === f.selMask);
  const drafting = editing && !!sel && !!f.maskDraft;
  const g = sel ? geom(sel, W, H) : null;

  useEffect(() => {
    if (!sel) return setFocusRight(false);
    setFocusRight(sel.corners.reduce((a, c) => a + c.x, 0) / 4 > 0.6);
  }, [sel?.corners, sel?.id]);

  const toFrac = (e: React.PointerEvent): Pt => {
    const r = ref.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const toPx = (e: React.PointerEvent): Pt => { const p = toFrac(e); return { x: p.x * W, y: p.y * H }; };
  const patchMask = (m: Mask) => sel && set({ surfaces: f.surfaces.map((s) => (s.id === sel.id ? { ...s, masks: s.masks?.map((k) => (k.id === m.id ? m : k)) } : s)) });

  const begin = (e: React.PointerEvent, s: Surface, corner: number | null) => {
    if (!editing || drafting) return;
    e.stopPropagation();
    ref.current!.setPointerCapture(e.pointerId);
    drag.current = { kind: "surface", id: s.id, corner, start: toFrac(e), orig: s.corners };
    // which window was tapped?
    let selCell = f.selCell;
    if (corner === null && s.cells) {
      const q = geom(s, W, H);
      if (q.inv) {
        const u = q.back(toPx(e));
        const hit = [...s.cells].reverse().find((c) => insideShape(c.shape, { x: (u.x - c.x) / c.w, y: (u.y - c.y) / c.h }));
        selCell = hit?.id ?? (f.sel === s.id ? f.selCell : undefined);
      }
    } else if (f.sel !== s.id) selCell = undefined;
    if (f.sel !== s.id || selCell !== f.selCell || (corner !== null && f.selCorner !== corner))
      set({ sel: s.id, selCell, selMask: f.sel === s.id ? f.selMask : undefined, selCorner: corner ?? f.selCorner });
  };
  const beginMask = (e: React.PointerEvent, d: Drag) => {
    e.stopPropagation();
    ref.current!.setPointerCapture(e.pointerId);
    drag.current = d;
  };

  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (d.kind === "surface") {
      const s = f.surfaces.find((x) => x.id === d.id);
      if (!s || s.locked) return;
      const p = toFrac(e);
      let dx = p.x - d.start.x, dy = p.y - d.start.y;
      const targets = f.surfaces.filter((x) => x.id !== d.id).flatMap((x) => x.corners);
      let g: Guides | null = null;
      if (snapOn && d.corner !== null) {
        const sp = snapPoint({ x: d.orig[d.corner].x + dx, y: d.orig[d.corner].y + dy }, targets, W, H);
        dx = sp.p.x - d.orig[d.corner].x; dy = sp.p.y - d.orig[d.corner].y; g = sp.g;
      } else if (snapOn) {
        const sm = snapMove(d.orig.map((c) => ({ x: c.x + dx, y: c.y + dy })), targets, W, H);
        dx += sm.dx; dy += sm.dy; g = sm.g;
      }
      setGuides(g && (g.x.length || g.y.length) ? g : null);
      const corners = d.orig.map((c, i) => (d.corner === null || d.corner === i ? { x: clamp01(c.x + dx), y: clamp01(c.y + dy) } : c)) as Quad;
      const moved = { x: corners[0].x - s.corners[0].x, y: corners[0].y - s.corners[0].y };
      return set({ surfaces: f.surfaces.map((x) => (x.id === d.id ? { ...x, corners, mesh: x.mesh && d.corner === null ? { ...x.mesh, pts: x.mesh.pts.map((q) => ({ x: q.x + moved.x, y: q.y + moved.y })) } : x.mesh } : x)) });
    }
    if (d.kind === "mesh-pt") {
      const s = f.surfaces.find((x) => x.id === d.id);
      if (!s?.mesh || s.locked) return;
      const p = toFrac(e);
      let q = { x: clamp01(d.orig.x + p.x - d.start.x), y: clamp01(d.orig.y + p.y - d.start.y) };
      if (snapOn) { const sp = snapPoint(q, f.surfaces.filter((x) => x.id !== d.id).flatMap((x) => x.corners), W, H); q = sp.p; setGuides(sp.g.x.length || sp.g.y.length ? sp.g : null); }
      const mesh = { ...s.mesh, pts: s.mesh.pts.map((k, i) => (i === d.i ? q : k)) };
      return set({ surfaces: f.surfaces.map((x) => (x.id === d.id ? { ...x, mesh, corners: meshCorners(mesh) } : x)) });
    }
    if (!g?.inv) return;
    const u = g.back(toPx(e));
    if (d.kind === "mask-move") patchMask(moveMask(d.orig, u.x - d.start.x, u.y - d.start.y));
    else if (d.kind === "mask-pt") patchMask({ ...d.orig, points: d.orig.points!.map((p, i) => (i === d.i ? u : p)) });
    else {
      // size from the finger's distance to the centre, measured along the mask's own (rotated) axes
      const m = d.orig, a = (-m.rot * Math.PI) / 180;
      const lx = (u.x - (m.x + m.w / 2)) * g.bw, ly = (u.y - (m.y + m.h / 2)) * g.bh;
      const w = Math.max(0.03, (2 * Math.abs(lx * Math.cos(a) - ly * Math.sin(a))) / g.bw), h = Math.max(0.03, (2 * Math.abs(lx * Math.sin(a) + ly * Math.cos(a))) / g.bh);
      patchMask({ ...m, x: m.x + m.w / 2 - w / 2, y: m.y + m.h / 2 - h / 2, w, h });
    }
  };
  const end = () => { drag.current = null; setGuides(null); };

  const stageDown = (e: React.PointerEvent) => {
    if (!editing) return;
    if (f.shapeDraft) {
      // drawing a new shape: each tap adds a corner; tapping the first one finishes it
      const p = toFrac(e), d = f.shapeDraft;
      if (d.length >= 3 && Math.hypot((d[0].x - p.x) * W, (d[0].y - p.y) * H) < 24) {
        const surf = drawnSurface(d, f.surfaces.length + 1);
        return set({ shapeDraft: undefined, surfaces: [...f.surfaces, surf], sel: surf.id, selCell: undefined, selMask: undefined });
      }
      return set({ shapeDraft: [...d, p] });
    }
    if (drafting && g?.inv) {
      // drawing a mask: each tap adds a point; tapping the first point closes it
      const u = g.back(toPx(e)), d = f.maskDraft!;
      if (d.length >= 3 && dist(g.out(d[0]), toPx(e)) < 24) {
        const m = makeMask("free", d);
        return set({ maskDraft: undefined, selMask: m.id, surfaces: f.surfaces.map((s) => (s.id === sel!.id ? { ...s, masks: [...(s.masks ?? []), m] } : s)) });
      }
      return set({ maskDraft: [...d, u] });
    }
    if (f.selMask) return set({ selMask: undefined });
    if (f.sel) set({ sel: undefined, selCell: undefined });
  };

  const showCorners = sel && !sel.mesh && !f.blackout && !selMask && !drafting;
  const showMesh = sel?.mesh && !f.blackout && !selMask && !drafting ? sel : null;

  return (
    <div ref={ref} className="stage frames-stage" onPointerMove={move} onPointerUp={end} onPointerCancel={end} onPointerDown={stageDown}>
      {f.bg && f.bg.kind !== "none" && (editing || f.bg.inPerform) && (
        f.bg.kind === "photo" ? f.bg.photoId && <div className="map-bg"><MediaView id={f.bg.photoId} fit="fill" /></div> : <SceneBackdrop props={props} />
      )}
      {f.surfaces.map((s) => (
        <SurfaceView key={s.id} s={s} W={W} H={H} test={f.test} editing={editing} selected={s.id === sel?.id} selCell={f.selCell} bpm={session.fx.bpm} onDown={(e) => begin(e, s, null)} />
      ))}
      {f.blackout && <div className="blackout" />}
      {guides && editing && (
        <svg className="guides" width={W} height={H}>
          {guides.x.map((x, i) => <line key={`x${i}`} x1={x * W} x2={x * W} y1={0} y2={H} />)}
          {guides.y.map((y, i) => <line key={`y${i}`} y1={y * H} y2={y * H} x1={0} x2={W} />)}
        </svg>
      )}
      {showCorners && (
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
      {showMesh && (() => {
        const m = showMesh.mesh!, at = (r: number, c: number) => m.pts[r * (m.cols + 1) + c];
        return (
          <svg className="handles" width={W} height={H}>
            <polygon points={meshOutline(m).map((p) => `${p.x * W},${p.y * H}`).join(" ")} />
            {Array.from({ length: m.rows + 1 }, (_, r) => <polyline key={`r${r}`} className="mesh-line" points={Array.from({ length: m.cols + 1 }, (_, c) => `${at(r, c).x * W},${at(r, c).y * H}`).join(" ")} />)}
            {Array.from({ length: m.cols + 1 }, (_, c) => <polyline key={`c${c}`} className="mesh-line" points={Array.from({ length: m.rows + 1 }, (_, r) => `${at(r, c).x * W},${at(r, c).y * H}`).join(" ")} />)}
            {m.pts.map((p, i) => (
              <g key={i} onPointerDown={(e) => { e.stopPropagation(); ref.current!.setPointerCapture(e.pointerId); drag.current = { kind: "mesh-pt", id: showMesh.id, i, start: toFrac(e), orig: p }; }}>
                <circle cx={p.x * W} cy={p.y * H} r={18} className="hit" />
                <circle cx={p.x * W} cy={p.y * H} r={7} className="dot" />
              </g>
            ))}
          </svg>
        );
      })()}
      {selMask && g?.h && !f.blackout && (() => {
        const toStage = (p: Pt) => g.out({ x: p.x / g.bw, y: p.y / g.bh });
        const outline = maskPx(selMask, g.bw, g.bh).map((r) => r.map(toStage));
        const c = g.out({ x: selMask.x + selMask.w / 2, y: selMask.y + selMask.h / 2 });
        const a = (selMask.rot * Math.PI) / 180;
        const lx = (selMask.w * g.bw) / 2, ly = (selMask.h * g.bh) / 2;
        const corner = toStage({ x: (selMask.x + selMask.w / 2) * g.bw + lx * Math.cos(a) - ly * Math.sin(a), y: (selMask.y + selMask.h / 2) * g.bh + lx * Math.sin(a) + ly * Math.cos(a) });
        return (
          <svg className="handles mask-handles" width={W} height={H}>
            {outline.map((r, i) => <polygon key={i} points={r.map((p) => `${p.x},${p.y}`).join(" ")} />)}
            <g onPointerDown={(e) => g.inv && beginMask(e, { kind: "mask-move", id: selMask.id, start: g.back(toPx(e)), orig: selMask })}>
              <circle cx={c.x} cy={c.y} r={26} className="hit" /><circle cx={c.x} cy={c.y} r={12} className="dot move" />
              <path d={`M${c.x - 6} ${c.y}h12M${c.x} ${c.y - 6}v12`} className="glyph" />
            </g>
            {selMask.shape === "free"
              ? selMask.points?.map((p, i) => { const q = g.out(p); return (
                <g key={i} onPointerDown={(e) => beginMask(e, { kind: "mask-pt", id: selMask.id, i, orig: selMask })}>
                  <circle cx={q.x} cy={q.y} r={20} className="hit" /><circle cx={q.x} cy={q.y} r={7} className="dot" />
                </g>); })
              : (
                <g onPointerDown={(e) => beginMask(e, { kind: "mask-size", id: selMask.id, orig: selMask })}>
                  <circle cx={corner.x} cy={corner.y} r={24} className="hit" /><circle cx={corner.x} cy={corner.y} r={10} className="dot size" />
                </g>
              )}
          </svg>
        );
      })()}
      {drafting && g?.h && (
        <svg className="handles" width={W} height={H}>
          <polyline className="draft" points={f.maskDraft!.map((p) => { const q = g.out(p); return `${q.x},${q.y}`; }).join(" ")} />
          {f.maskDraft!.map((p, i) => { const q = g.out(p); return <circle key={i} cx={q.x} cy={q.y} r={i === 0 ? 11 : 6} className={i === 0 ? "dot first" : "dot"} />; })}
        </svg>
      )}
      {f.shapeDraft && editing && (
        <svg className="handles" width={W} height={H}>
          <polyline className="draft" points={f.shapeDraft.map((p) => `${p.x * W},${p.y * H}`).join(" ")} />
          {f.shapeDraft.map((p, i) => <circle key={i} cx={p.x * W} cy={p.y * H} r={i === 0 ? 11 : 6} className={i === 0 ? "dot first" : "dot"} />)}
        </svg>
      )}
      {sel && !f.blackout && !drafting && !f.shapeDraft && (() => {
        const p = selToolsPos(sel.mesh ? meshOutline(sel.mesh) : sel.corners, W, H);
        return (
          <div className="sel-tools" style={{ left: p.x, top: p.y }} onPointerDown={(e) => e.stopPropagation()}>
            <button aria-label="Duplicate shape" onClick={() => { const d = duplicate(sel); set({ surfaces: [...f.surfaces, d], sel: d.id, selCell: d.cells?.[0]?.id, selMask: undefined }); }}>⧉</button>
            <button aria-label="Delete shape" className="danger" onClick={() => set({ surfaces: f.surfaces.filter((s) => s.id !== sel.id), sel: undefined, selCell: undefined, selMask: undefined })}>🗑</button>
          </div>
        );
      })()}
      {f.shapeDraft && editing && <div className="view-tag">Tap each corner of your shape · tap the first dot to finish</div>}
      {drafting && <div className="view-tag">Tap round the area to mask · tap the first dot to finish</div>}
      {selMask && !drafting && <div className="view-tag">{selMask.shape === "free" ? "Drag ✛ to move · drag a dot to reshape" : "Drag ✛ to move · drag the outer dot to resize"}</div>}
      {editing && f.surfaces.length === 0 && (
        <div className="empty-hint">Blank map<small>Open the controls to add shapes, frames and windows</small></div>
      )}
    </div>
  );
}
