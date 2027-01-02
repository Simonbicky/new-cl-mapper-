import { selToolsPos } from "./selTools";
import { scaleSurface } from "./sizing";
import { middleOf, nearAngle, turnShape } from "./turn";
import { LINE_A, LINE_B } from "./wall";
import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import type { FramesState, Mask, Pt, Quad, Surface } from "../../store/session";
import type { ModeProps } from "../types";
import { apply, homography } from "./homography";
import { surfaceContent } from "./layouts";
import { makeMask, maskPx, moveMask } from "./masks";
import { insideShape, outerPolys, svgD } from "./shapes";
import { snapMove, snapPoint, type Guides } from "./snapping";
import { contentsOf, showsLive, WarpSurface } from "./WarpSurface";
import { live, LIVE_ID, onLive, startLive } from "../../media/live";
import { isPhone, onWebcam, webcam } from "../../media/webcam";
import { FrontLayer } from "./FrontLayer";
import { isAway } from "../../store/db";
import { mediaTrouble, onTrouble } from "../fx/paint";
import { meshCorners } from "./mesh";
import { mapSurface, surfaceMap, surfaceOutline } from "./warp";
import { copyOf, drawnSurface, keepBox } from "./model";
import { isTri, seenEdge } from "./solids";
import { liftFor } from "../../shell/snap";
import { createPortal } from "react-dom";
import { Mark } from "../../shell/Brand";
import { Pic } from "../../shell/Pic";
import { Starts } from "./Starts";
import { Loupe } from "./Loupe";
import { setBand } from "../../live/band";
import { isSlow, setSensory } from "../../live/sensory";
import { TouchLayer } from "./TouchLayer";
import type { Sensory } from "../../store/session";
import { CameraBackdrop } from "../../media/CameraBackdrop";
import { MediaView } from "../../media/MediaPicker";

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
/** An angle as −180 to 180. */
const half = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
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

/** Messages drawn over a shape while editing: what's missing, or the camera's state. */
function EditLabels({ s, W, H }: { s: Surface; W: number; H: number }) {
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  useEffect(() => onLive(rerender), []);
  useEffect(() => onTrouble(rerender), []);
  const at = surfaceMap(s);
  const span = (u0: number, u1: number, v: number) => { const a = at(u0, v), b = at(u1, v); return Math.hypot((b.x - a.x) * W, (b.y - a.y) * H); };
  const items = s.cells ? s.cells.map((c, i) => ({ c: c.content, p: at(c.x + c.w / 2, c.y + c.h / 2), room: span(c.x, c.x + c.w, c.y + c.h / 2), name: `Window ${i + 1}`, short: `${i + 1}` })) : [{ c: surfaceContent(s), p: at(0.5, 0.5), room: span(0, 1, 0.5), name: s.name, short: s.name.match(/\d+$/)?.[0] ?? "" }];
  return <>{items.map(({ c, p, name, short, room }, i) => {
    const cam = c.kind === "media" && c.mediaId === LIVE_ID;
    const hint = cam && isAway() ? "Live camera" : cam ? (live.status === "on" ? null : live.message || "Tap to start the live ghost") : c.kind === "media" && !c.mediaId ? isPhone() ? "Tap Media below" : "Drop a file here, or use Media" : c.kind === "media" && mediaTrouble(c.mediaId) ? (mediaTrouble(c.mediaId) === "missing" ? (isAway() ? "On the show screen" : "Not on this device") : "Can't open this file") : c.kind === "effects" && !c.effects?.length ? "Tap Media to pick an effect" : null;
    return hint && <text key={i} className="surface-label" x={p.x * W} y={p.y * H}><tspan x={p.x * W} dy={room > 160 ? "-0.2em" : 0}>{room > name.length * 9 ? name : short}</tspan>{room > 160 && <tspan className="small" x={p.x * W} dy="1.5em">{hint}</tspan>}</text>;
  })}</>;
}

function SurfaceView({ s, light, calm, W, H, test, editing, selected, picked, selCell, bpm, onDown }: {
  s: Surface; light: boolean; calm?: Sensory; W: number; H: number; test: boolean; editing: boolean; selected: boolean; picked: boolean; selCell?: string; bpm: number; onDown: (e: React.PointerEvent) => void;
}) {
  const at = surfaceMap(s), px = (p: Pt) => { const q = at(p.x, p.y); return { x: q.x * W, y: q.y * H }; };
  const cell = selected ? s.cells?.find((c) => c.id === selCell) : undefined;
  // the tap area is the shape itself; straight sides are cut up so they follow a bent mesh
  const area = () => svgD(outerPolys(s).map((r) => r.flatMap((p, i) => { const n = r[(i + 1) % r.length]; return Array.from({ length: s.mesh ? 12 : 1 }, (_, k) => ({ x: p.x + ((n.x - p.x) * k) / 12, y: p.y + ((n.y - p.y) * k) / 12 })); })), px);
  return (
    <>
      <WarpSurface s={s} light={light} W={W} H={H} test={test} bpm={bpm} editing={editing} calm={calm} />
      {editing && (
        <svg className="surface-hit" width={W} height={H}>
          <path data-shape={s.id} d={area()} fillRule="evenodd" className={picked ? "picked" : ""} onPointerDown={onDown} onClick={() => { if (!isAway() && showsLive(s) && live.status !== "on") startLive(); }} />
          {cell && <path className="cell-line" d={svgD([[{ x: cell.x, y: cell.y }, { x: cell.x + cell.w, y: cell.y }, { x: cell.x + cell.w, y: cell.y + cell.h }, { x: cell.x, y: cell.y + cell.h }]], px)} />}
          {!test && <EditLabels s={s} W={W} H={H} />}
        </svg>
      )}
    </>
  );
}

type Drag =
  /** The ⤢ button: up or right is bigger, down or left smaller. */
  | { kind: "scale"; start: Pt; orig: Surface }
  /** Zoomed in, and dragging the picture about. */
  | { kind: "pan"; x: number; y: number }
  | { kind: "pinch"; gap: number; mid: Pt; angle: number; twist: number; orig: Surface; list: Surface[] }
  /** The round arrow: turns with the finger, as if on a dial round the shape. */
  | { kind: "turn"; angle: number; by: number; about: Pt; orig: Surface; list: Surface[] }
  | { kind: "surface"; id: string; corner: number | null; start: Pt; orig: Quad }
  | { kind: "mask-move"; id: string; start: Pt; orig: Mask }
  | { kind: "mask-size"; id: string; orig: Mask }
  | { kind: "mask-pt"; id: string; i: number; orig: Mask }
  | { kind: "mesh-pt"; id: string; i: number; start: Pt; orig: Pt };

export function FramesStage(props: ModeProps) {
  const { session, update, perform, setFocusRight } = props;
  const ref = useRef<HTMLDivElement>(null);
  const { w: W, h: H } = useStageSize(ref);
  const f = session.frames;
  const set = (p: Partial<FramesState>) => update({ frames: { ...session.frames, ...p, ...(p.surfaces ? { surfaces: keepBox(session.frames.surfaces, p.surfaces) } : {}) } });
  const drag = useRef<Drag | null>(null);
  /** The corner or grid point under the finger, shown magnified. */
  const [zoom, setZoom] = useState<{ kind: "corner" | "mesh"; i: number } | null>(null);
  /** Fingers on the stage, in stage pixels, for pinching. */
  const fingers = useRef(new Map<number, Pt>());
  /** The shape the first finger just let go of by landing beside it, so a pinch round a small shape still works. */
  const dropped = useRef<string | undefined>(undefined);
  /** Size while resizing, as a share of where it started. */
  const [pct, setPct] = useState<number | null>(null);
  /** How far it's turned, while turning. */
  const [angle, setAngle] = useState<number | null>(null);
  const dial = (p: Pt, c: Pt) => (Math.atan2((p.y - c.y) * H, (p.x - c.x) * W) * 180) / Math.PI;
  const [guides, setGuides] = useState<Guides | null>(null);
  setBand(session.band, f.surfaces, W && H ? W / H : undefined, session.fx.bpm); setSensory(session.sensory); // before the shapes paint
  const editing = !perform;
  const cam = useSyncExternalStore(onWebcam, webcam);
  /** Previewing on a picture of the place: the projection lights it up, as it would a real cloth, instead of covering it. */
  const onPhoto = !!f.bg?.front && f.bg.kind !== "none" && (editing || !!f.bg.inPerform);
  const snapOn = session.snap !== false;
  const sel = editing ? f.surfaces.find((s) => s.id === f.sel) : undefined;
  const selMask = sel?.masks?.find((m) => m.id === f.selMask);
  const drafting = editing && !!sel && !!f.maskDraft;
  const g = sel ? geom(sel, W, H) : null;

  useEffect(() => {
    if (!sel) return setFocusRight(false);
    setFocusRight(sel.corners.reduce((a, c) => a + c.x, 0) / 4 > 0.6);
  }, [sel?.corners, sel?.id]);

  // With a panel open, slide the stage up so the shape stays in view. Worked out when the panel or shape changes, not mid-drag.
  const [lift, setLift] = useState(0);
  useEffect(() => {
    if (!sel || props.sheetTop === undefined) return setLift(0);
    const ys = surfaceOutline(sel).map((p) => p.y * H);
    setLift(liftFor(Math.min(...ys), Math.max(...ys), props.sheetTop));
  }, [sel?.id, props.sheetTop, H]);

  const toFrac = (e: React.PointerEvent): Pt => {
    const r = ref.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const toPx = (e: React.PointerEvent): Pt => { const p = toFrac(e); return { x: p.x * W, y: p.y * H }; };
  const patchMask = (m: Mask) => sel && set({ surfaces: f.surfaces.map((s) => (s.id === sel.id ? { ...s, masks: s.masks?.map((k) => (k.id === m.id ? m : k)) } : s)) });

  const begin = (e: React.PointerEvent, s: Surface, corner: number | null) => {
    if (!editing || drafting || f.shapeDraft) return; // while drawing, taps on a shape still place a corner
    e.stopPropagation();
    if (f.picking) { // choosing shapes to line up
      const p = f.pick ?? [];
      return set({ pick: p.includes(s.id) ? p.filter((k) => k !== s.id) : [...p, s.id] });
    }
    ref.current!.setPointerCapture(e.pointerId);
    drag.current = { kind: "surface", id: s.id, corner, start: toFrac(e), orig: s.corners };
    props.setBusy?.(true);
    if (corner !== null) setZoom({ kind: "corner", i: corner });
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
    if (f.sel !== s.id || selCell !== f.selCell || f.selCorner !== (corner ?? undefined))
      set({ sel: s.id, selCell, selMask: f.sel === s.id ? f.selMask : undefined, selCorner: corner ?? undefined });
  };
  const beginMask = (e: React.PointerEvent, d: Drag) => {
    e.stopPropagation();
    ref.current!.setPointerCapture(e.pointerId);
    drag.current = d;
    props.setBusy?.(true);
  };

  const pinchNow = () => { const [a, b] = [...fingers.current.values()]; return { gap: Math.max(20, dist(a, b)), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI }; };
  const canPinch = editing && !selMask && !drafting && !f.picking && !f.shapeDraft && !f.blackout && !f.ruler;
  // runs before the shapes see the touch, so a second finger pinches instead of picking something else up
  const fingerDown = (e: React.PointerEvent) => {
    if (!editing || e.pointerType === "mouse") return;
    if (e.isPrimary) fingers.current.clear(); // a lift the browser never reported
    fingers.current.set(e.pointerId, toPx(e));
    if (fingers.current.size < 2) return;
    e.stopPropagation();
    const on = sel ?? f.surfaces.find((s) => s.id === dropped.current);
    if (fingers.current.size > 2 || !canPinch || !on || on.locked) return;
    fingers.current.forEach((_, id) => { try { ref.current!.setPointerCapture(id); } catch { /* already lifted */ } });
    drag.current = { kind: "pinch", ...pinchNow(), twist: 0, orig: on, list: f.surfaces };
    setGuides(null); setZoom(null); setPct(1); props.setBusy?.(true);
  };
  const resize = (orig: Surface, k: number, by?: Pt) => {
    const next = scaleSurface(orig, k, by), w = (s: Surface) => dist(s.corners[0], s.corners[2]);
    setPct(w(next) / w(orig));
    set({ sel: orig.id, selCorner: undefined, surfaces: f.surfaces.map((x) => (x.id === orig.id ? next : x)) });
  };

  const move = (e: React.PointerEvent) => {
    if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, toPx(e));
    const d = drag.current;
    if (!d) return;
    if (d.kind === "pan") { const dx = e.clientX - d.x, dy = e.clientY - d.y; drag.current = { kind: "pan", x: e.clientX, y: e.clientY }; return props.onPan?.(dx, dy); }
    if (d.kind === "scale") { const p = toPx(e); return resize(d.orig, Math.exp((p.x - d.start.x - (p.y - d.start.y)) / 180)); }
    if (d.kind === "pinch") {
      if (fingers.current.size < 2) return;
      const n = pinchNow(), twist = half(n.angle - d.angle), k = { x: (n.mid.x - d.mid.x) / W, y: (n.mid.y - d.mid.y) / H };
      if (!d.twist && Math.abs(twist) < 12) return resize(d.orig, n.gap / d.gap, k); // a pinch is never quite straight, so a little twist doesn't count
      if (!d.twist) d.twist = twist > 0 ? 12 : -12;
      const by = nearAngle(d.orig.turn ?? 0, twist - d.twist, snapOn), sized = d.orig.box ? d.orig : scaleSurface(d.orig, n.gap / d.gap, k), list = d.list.map((x) => (x.id === sized.id ? sized : x));
      setPct(null); setAngle((d.orig.turn ?? 0) + by);
      return set({ sel: d.orig.id, selCorner: undefined, surfaces: turnShape(list, sized, by, W / H) });
    }
    if (d.kind === "turn") {
      const p = toFrac(e), now = dial(p, d.about); d.by += half(now - d.angle); d.angle = now;
      const by = nearAngle(d.orig.turn ?? 0, d.by, snapOn); setAngle((d.orig.turn ?? 0) + by);
      return set({ selCorner: undefined, surfaces: turnShape(d.list, d.orig, by, W / H, d.about) });
    }
    if (d.kind === "surface") {
      const s = f.surfaces.find((x) => x.id === d.id);
      if (!s || s.locked) return;
      const p = toFrac(e);
      let dx = p.x - d.start.x, dy = p.y - d.start.y;
      const targets = f.surfaces.filter((x) => x.id !== d.id && !(x.box && x.box === s.box)).flatMap((x) => x.corners);
      let g: Guides | null = null;
      if (snapOn && d.corner !== null) {
        const sp = snapPoint({ x: d.orig[d.corner].x + dx, y: d.orig[d.corner].y + dy }, targets, W, H);
        dx = sp.p.x - d.orig[d.corner].x; dy = sp.p.y - d.orig[d.corner].y; g = sp.g;
      } else if (snapOn) {
        const sm = snapMove(d.orig.map((c) => ({ x: c.x + dx, y: c.y + dy })), targets, W, H);
        dx += sm.dx; dy += sm.dy; g = sm.g;
      }
      setGuides(g && (g.x.length || g.y.length) ? g : null);
      if (d.corner !== null) return set({ surfaces: f.surfaces.map((x) => (x.id === d.id ? { ...x, corners: d.orig.map((c, i) => (d.corner === i ? { x: clamp01(c.x + dx), y: clamp01(c.y + dy) } : c)) as Quad } : x)) });
      // moving the whole shape never changes its form: it just can't be dragged so far that its middle leaves the stage
      const mid = d.orig.reduce((a, c) => ({ x: a.x + c.x / 4, y: a.y + c.y / 4 }), { x: 0, y: 0 });
      dx = Math.min(1 - Math.min(mid.x, 1), Math.max(-Math.max(mid.x, 0), dx)); dy = Math.min(1 - Math.min(mid.y, 1), Math.max(-Math.max(mid.y, 0), dy));
      const mx = d.orig[0].x + dx - s.corners[0].x, my = d.orig[0].y + dy - s.corners[0].y;
      return set({ surfaces: f.surfaces.map((x) => (x.id === d.id ? mapSurface(x, (q) => ({ x: q.x + mx, y: q.y + my })) : x)) });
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
  const end = (e: React.PointerEvent) => { fingers.current.delete(e.pointerId); drag.current = null; dropped.current = undefined; setPct(null); setAngle(null); setGuides(null); setZoom(null); props.setBusy?.(false); };

  const stageDown = (e: React.PointerEvent) => {
    if (!editing || f.picking) return;
    if (f.shapeDraft) {
      // drawing a new shape: each tap adds a corner; tapping the first one finishes it
      const p = toFrac(e), d = f.shapeDraft;
      if (d.length >= 3 && Math.hypot((d[0].x - p.x) * W, (d[0].y - p.y) * H) < 24) {
        const surf = drawnSurface(d, f.surfaces.length + 1);
        return set({ shapeDraft: undefined, surfaces: [...f.surfaces, surf], sel: surf.id, selCorner: undefined, selCell: undefined, selMask: undefined });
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
    if (props.onPan) { ref.current!.setPointerCapture(e.pointerId); drag.current = { kind: "pan", x: e.clientX, y: e.clientY }; }
    if (f.selMask) return set({ selMask: undefined });
    dropped.current = f.sel;
    if (f.sel) set({ sel: undefined, selCorner: undefined, selCell: undefined });
  };

  const showCorners = sel && !f.picking && (!sel.mesh || sel.round) && !f.blackout && !selMask && !drafting;
  const showMesh = sel?.mesh && !sel.round && !f.picking && !f.blackout && !selMask && !drafting ? sel : null;

  return (
    <div ref={ref} className="stage frames-stage" style={lift ? { transform: `translateY(${-lift}px)`, "--lift": `${lift}px` } as React.CSSProperties : undefined} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onPointerDownCapture={fingerDown} onPointerDown={stageDown}>
      {f.bg && f.bg.kind !== "none" && (editing || f.bg.inPerform) && (
        f.bg.kind === "camera" ? <CameraBackdrop fit={f.bg.fit ?? "fill"} dim={onPhoto ? f.bg.dim : undefined} /> : f.bg.photoId && <div className="map-bg" style={onPhoto && f.bg.dim ? { filter: `brightness(${1 - f.bg.dim * 0.85})` } : undefined}><MediaView id={f.bg.photoId} fit={f.bg.fit ?? "fill"} /></div>
      )}
      {f.surfaces.filter((s) => !s.hidden).map((s) => (
        <SurfaceView key={s.id} s={s} light={onPhoto} calm={session.sensory} W={W} H={H} test={f.test} editing={editing} selected={s.id === sel?.id} picked={!!f.picking && !!f.pick?.includes(s.id)} selCell={f.selCell} bpm={session.fx.bpm} onDown={(e) => begin(e, s, null)} />
      ))}
      {f.bg?.front && f.bg.kind !== "none" && (editing || f.bg.inPerform) && !isAway() && <FrontLayer bg={f.bg} W={W} H={H} mirror={f.bg.kind === "camera" && cam.mirror} tapping={editing && !!f.fronting} toast={props.toast} onTap={(p) => set({ bg: { ...f.bg!, taps: [...(f.bg!.taps ?? []), p] } })} />}
      {!editing && (session.sensory?.on || f.surfaces.some((x) => contentsOf(x).some((c) => c.effects?.some((e) => isSlow(e.id))))) && <TouchLayer />}
      {f.blackout && <div className="blackout" />}
      {guides && editing && (
        <svg className="guides" width={W} height={H}>
          {guides.x.map((x, i) => <line key={`x${i}`} x1={x * W} x2={x * W} y1={0} y2={H} />)}
          {guides.y.map((y, i) => <line key={`y${i}`} y1={y * H} y2={y * H} x1={0} x2={W} />)}
        </svg>
      )}
      {showCorners && (
        <svg className="handles" width={W} height={H}>
          <polygon points={seenEdge(sel, sel.round ? surfaceOutline(sel) : sel.corners).map((c) => `${c.x * W},${c.y * H}`).join(" ")} />
          {sel.corners.map((c, i) => !(isTri(sel) && i === 1) && (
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
            <polygon points={surfaceOutline(showMesh).map((p) => `${p.x * W},${p.y * H}`).join(" ")} />
            {Array.from({ length: m.rows + 1 }, (_, r) => <polyline key={`r${r}`} className="mesh-line" points={Array.from({ length: m.cols + 1 }, (_, c) => `${at(r, c).x * W},${at(r, c).y * H}`).join(" ")} />)}
            {Array.from({ length: m.cols + 1 }, (_, c) => <polyline key={`c${c}`} className="mesh-line" points={Array.from({ length: m.rows + 1 }, (_, r) => `${at(r, c).x * W},${at(r, c).y * H}`).join(" ")} />)}
            {m.pts.map((p, i) => (
              <g key={i} onPointerDown={(e) => { e.stopPropagation(); ref.current!.setPointerCapture(e.pointerId); drag.current = { kind: "mesh-pt", id: showMesh.id, i, start: toFrac(e), orig: p }; setZoom({ kind: "mesh", i }); props.setBusy?.(true); }}>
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
      {sel && !f.picking && !f.blackout && !drafting && !f.shapeDraft && f.selCorner === undefined && props.toolsAt !== null && (() => {
        const out = props.toolsAt, p = out ?? selToolsPos(seenEdge(sel, surfaceOutline(sel)), W, H, props.topClear);
        const tools = (
          <div className={`sel-tools ${out ? "apart" : ""}`} style={{ left: p.x, top: p.y }} onPointerDown={(e) => e.stopPropagation()}>
            {!sel.locked && <button aria-label="Resize the whole shape: drag up for bigger, down for smaller" onPointerDown={(e) => {
              e.stopPropagation(); ref.current!.setPointerCapture(e.pointerId);
              drag.current = { kind: "scale", start: toPx(e), orig: sel }; setPct(1); props.setBusy?.(true);
            }} onKeyDown={(e) => { const k = e.key === "ArrowUp" ? 1.05 : e.key === "ArrowDown" ? 1 / 1.05 : 0; if (k) { e.preventDefault(); set({ surfaces: f.surfaces.map((x) => (x.id === sel.id ? scaleSurface(x, k) : x)) }); } }}><Pic id="resize" /></button>}
            {!sel.locked && <button aria-label="Turn the shape: drag round it" onPointerDown={(e) => {
              e.stopPropagation(); ref.current!.setPointerCapture(e.pointerId); const about = middleOf(sel.box ? f.surfaces.filter((x) => x.box === sel.box) : [sel]);
              drag.current = { kind: "turn", angle: dial(toFrac(e), about), by: 0, about, orig: sel, list: f.surfaces }; setAngle(sel.turn ?? 0); props.setBusy?.(true);
            }} onKeyDown={(e) => { const k = e.key === "ArrowRight" ? 5 : e.key === "ArrowLeft" ? -5 : 0; if (k) { e.preventDefault(); e.stopPropagation(); set({ surfaces: turnShape(f.surfaces, sel, k, W / H) }); } }}><Pic id="turn" /></button>}
            <button aria-label="Duplicate shape" onClick={() => { const { made, sel: d } = copyOf(f.surfaces, sel); set({ surfaces: [...f.surfaces, ...made], sel: d.id, selCorner: undefined, selCell: d.cells?.[0]?.id, selMask: undefined }); }}><Pic id="copy" /></button>
            <button aria-label={sel.googly ? "Take the googly eyes off" : "Add googly eyes"} title="Googly eyes" aria-pressed={!!sel.googly} className={sel.googly ? "on" : ""} onClick={() => set({ surfaces: f.surfaces.map((s) => (s.id === sel.id ? { ...s, googly: !s.googly || undefined } : s)) })}><Pic id="eyes" size={22} /></button>
            <button aria-label="Delete shape" className="danger" onClick={() => set({ surfaces: f.surfaces.filter((s) => s.id !== sel.id && !(sel.box && s.box === sel.box)), sel: undefined, selCorner: undefined, selCell: undefined, selMask: undefined })}><Pic id="bin" /></button>
          </div>
        );
        return out ? createPortal(tools, document.body) : tools; // off the picture, so it is never in the way of a small one
      })()}
      {zoom && sel && (() => {
        const at = zoom.kind === "corner" ? sel.corners[zoom.i] : sel.mesh?.pts[zoom.i];
        return at && <Loupe at={at} outlines={f.surfaces.map(surfaceOutline)} W={W} H={H} />;
      })()}
      {pct !== null && <div className="view-tag">Size {Math.round(pct * 100)}%</div>}
      {angle !== null && <div className="view-tag">Turned {Math.round(half(angle))}°</div>}
      {f.picking && editing && <button className="view-tag tap" onPointerDown={(e) => e.stopPropagation()} onClick={() => { set({ picking: undefined }); props.openSheet(); }}>Tap the shapes to line up · <b>Done ({f.pick?.length ?? 0})</b></button>}
      {f.fronting && editing && <button className="view-tag tap" onPointerDown={(e) => e.stopPropagation()} onClick={() => { set({ fronting: undefined }); props.openTool?.("backdrop"); }}>Tap a drum, a stand or an amp to bring it forward · <b>Done</b></button>}
      {f.shapeDraft && editing && <div className="view-tag">Tap each corner of your shape · tap the first dot to finish</div>}
      {drafting && <div className="view-tag">Tap round the area to mask · tap the first dot to finish</div>}
      {selMask && !drafting && <div className="view-tag">{selMask.shape === "free" ? "Drag ✛ to move · drag a dot to reshape" : "Drag ✛ to move · drag the outer dot to resize"}</div>}
      {f.ruler && (() => {
        // also drawn in the output window, so it can be measured there
        const ax = LINE_A.from * W, bx = LINE_A.to * W, ay = LINE_B.from * H, by = LINE_B.to * H, t = 14;
        return (
          <svg className="ruler" width={W} height={H}>
            <path d={`M${ax} ${H / 2}H${bx}M${ax} ${H / 2 - t}v${2 * t}M${bx} ${H / 2 - t}v${2 * t}`} />
            <path className="b" d={`M${W / 2} ${ay}V${by}M${W / 2 - t} ${ay}h${2 * t}M${W / 2 - t} ${by}h${2 * t}`} />
            <text x={ax + (bx - ax) * 0.2} y={H / 2 - 16}>A</text><text className="b" x={W / 2 + 22} y={ay + (by - ay) * 0.2}>B</text>
          </svg>
        );
      })()}
      {f.ruler && editing && props.sheetTop === undefined && <button className="view-tag tap measure" onPointerDown={(e) => e.stopPropagation()} onClick={props.openSheet}>Measure lines A and B on the wall · <b>Type them in</b></button>}
      {editing && !f.ruler && !f.shapeDraft && f.surfaces.length === 0 && (!f.bg || f.bg.kind === "none") && <>
        <div className="empty-hint"><Mark size={props.toolsAt ? 44 : 84} />Blank map<small>Add a shape, or start with one of these</small>{!props.toolsAt && <Starts {...props} />}</div>
        {props.toolsAt && createPortal(<div className="starts-below" style={{ top: props.toolsAt.y - 22 }}><Starts {...props} />{isPhone() && window.innerWidth < 620 && <p>Turn your phone sideways for a bigger picture</p>}</div>, document.body)}
      </>}
    </div>
  );
}
