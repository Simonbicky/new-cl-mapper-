import { useRef } from "react";
import { MediaView } from "../../media/MediaPicker";
import type { GhostState } from "../../store/session";
import type { ModeProps } from "../types";
import { imageSize, NEC, PHONE, reflect } from "./optics";
import { clampFig } from "./clamp";

type P = { x: number; y: number };

/** Side-view geometry in cm. Front of the rig (viewer side) is x = 0, floor is y = 0. */
export function sideGeometry(g: GhostState) {
  const a = (g.pane.angleDeg * Math.PI) / 180;
  const L = g.pane.h;
  if (g.source === "phone") {
    const box = g.box ?? { w: 30, h: 25, d: 25 };
    const b = Math.min(box.d, L * Math.cos(a) + box.d * 0.08);
    const top: P = { x: b - L * Math.cos(a), y: L * Math.sin(a) };
    const bot: P = { x: b, y: 0 };
    const len = Math.min(PHONE.screenCm.long, b - top.x);
    const src: [P, P] = [{ x: top.x + 0.5, y: 0.8 }, { x: top.x + 0.5 + len, y: 0.8 }];
    const ghost = src.map((p) => reflect(p, top, bot)) as [P, P];
    return { box, pane: [top, bot] as [P, P], src, ghost, scale: "cm" as const, eye: { x: -box.d * 0.7, y: box.h * 0.55 } };
  }
  const img = imageSize(g.throwM); // m
  const depth = img.h * 100; // screen lies flat, short side along depth (cm)
  const top: P = { x: 0, y: Math.max(L * Math.sin(a), depth) };
  const bot: P = { x: top.y / Math.tan(a), y: 0 };
  const src: [P, P] = [{ x: 4, y: 1 }, { x: 4 + depth, y: 1 }];
  const ghost = src.map((p) => reflect(p, top, bot)) as [P, P];
  return { box: undefined, pane: [top, bot] as [P, P], src, ghost, scale: "m" as const, eye: { x: -depth * 1.4, y: 160 }, depth };
}

function SideView({ g }: { g: GhostState }) {
  const geo = sideGeometry(g);
  const pts = [geo.eye, ...geo.pane, ...geo.src, ...geo.ghost, ...(geo.box ? [{ x: geo.box.d, y: geo.box.h }, { x: 0, y: 0 }] : [])];
  const minX = Math.min(...pts.map((p) => p.x)), maxX = Math.max(...pts.map((p) => p.x));
  const maxY = Math.max(...pts.map((p) => p.y));
  const pad = (maxX - minX) * 0.1, W = maxX - minX + pad * 5, H = maxY + pad * 2.5; // extra room on the right for labels
  const fs = W / 28;
  const tx = (p: P) => `${p.x - minX + pad},${H - pad * 1.5 - p.y}`;
  const X = (p: P) => p.x - minX + pad, Y = (p: P) => H - pad * 1.5 - p.y;
  const gm = { x: (geo.ghost[0].x + geo.ghost[1].x) / 2, y: (geo.ghost[0].y + geo.ghost[1].y) / 2 };
  const ghostH = Math.abs(geo.ghost[0].y - geo.ghost[1].y);
  const fmt = (cm: number) => (geo.scale === "m" && cm >= 100 ? `${(cm / 100).toFixed(2)} m` : `${cm.toFixed(1)} cm`);
  return (
    <svg className="ghost-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" style={{ fontSize: fs }}>
      <line x1={0} x2={W} y1={Y({ x: 0, y: 0 })} y2={Y({ x: 0, y: 0 })} className="floor" />
      {geo.box && <rect x={X({ x: 0, y: 0 })} y={Y({ x: 0, y: geo.box.h })} width={geo.box.d} height={geo.box.h} className="box" />}
      {geo.box && <line x1={X({ x: geo.box.d, y: 0 })} x2={X({ x: geo.box.d, y: 0 })} y1={Y({ x: 0, y: 0 })} y2={Y({ x: 0, y: geo.box.h })} className="backdrop" />}
      {geo.box && <line x1={X({ x: 0, y: 0 })} x2={X({ x: 0, y: 0 })} y1={Y({ x: 0, y: 0 })} y2={Y({ x: 0, y: geo.box.h * 0.12 })} className="baffle" />}
      <line x1={X(geo.eye)} y1={Y(geo.eye)} x2={X(gm)} y2={Y(gm)} className="sight" />
      <line x1={X(geo.pane[0])} y1={Y(geo.pane[0])} x2={X(geo.pane[1])} y2={Y(geo.pane[1])} className="pane" />
      <line x1={X(geo.src[0])} y1={Y(geo.src[0])} x2={X(geo.src[1])} y2={Y(geo.src[1])} className="src" />
      <line x1={X(geo.ghost[0])} y1={Y(geo.ghost[0])} x2={X(geo.ghost[1])} y2={Y(geo.ghost[1])} className="ghost" />
      {[0, 1].map((i) => <line key={i} x1={X(geo.src[i])} y1={Y(geo.src[i])} x2={X(geo.ghost[i])} y2={Y(geo.ghost[i])} className="ray" />)}
      <circle cx={X(geo.eye)} cy={Y(geo.eye)} r={fs * 0.5} className="eye" />
      <text x={X(geo.eye)} y={Y(geo.eye) - fs} textAnchor="middle">Viewer</text>
      <text x={X(geo.src[0])} y={Y(geo.src[0]) + fs * 1.4}>{g.source === "phone" ? "Phone, screen up" : "Screen, lying flat"}</text>
      <text x={X(geo.pane[0]) + fs * 0.4} y={Y(geo.pane[0]) - fs * 0.4} className="lbl-pane">Pane {g.pane.angleDeg}°</text>
      <text x={X(gm) + fs * 0.6} y={Y(gm)} className="lbl-ghost">Ghost ≤ {fmt(ghostH)}</text>
      {geo.box && <text x={X({ x: geo.box.d, y: 0 }) + fs * 0.4} y={Y({ x: 0, y: geo.box.h * 0.15 })} className="lbl-dim">Backdrop</text>}
      {geo.box && <text x={X({ x: geo.box.d / 2, y: 0 })} y={Y({ x: 0, y: 0 }) + fs * 2.6} textAnchor="middle" className="lbl-dim">Depth {geo.box.d} cm · Height {geo.box.h} cm</text>}
      {g.source === "projector" && <text x={X(geo.src[0])} y={Y(geo.src[0]) + fs * 2.8} className="lbl-dim">{NEC.name} at {g.throwM.toFixed(2)} m throw</text>}
    </svg>
  );
}

function GhostFigure({ g, output }: { g: GhostState; output: boolean }) {
  const t = `translate(-50%,-50%) scale(${g.fig.scale})${output && g.fig.flip ? " scaleY(-1)" : ""}`;
  return (
    <div className="ghost-fig" style={{ left: `${g.fig.x * 100}%`, top: `${g.fig.y * 100}%`, transform: t, mixBlendMode: output ? undefined : "screen" }}>
      {g.mediaId ? <MediaView id={g.mediaId} fit="fit" /> : <div className="ghost-placeholder">Pick a ghost video</div>}
    </div>
  );
}

export function GhostStage({ session, update, perform }: ModeProps) {
  const g = session.ghost;
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; fx: number; fy: number } | null>(null);
  const view = perform && g.view === "plan" ? "output" : g.view;
  const set = (p: Partial<GhostState>) => update({ ghost: { ...g, ...p } });

  if (view === "plan") return <div className="stage ghost-plan"><SideView g={g} /></div>;

  const down = (e: React.PointerEvent) => {
    if (perform) return;
    ref.current!.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, fx: g.fig.x, fy: g.fig.y };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const r = ref.current!.getBoundingClientRect();
    set({ fig: { ...g.fig, ...clampFig(d.fx + (e.clientX - d.x) / r.width, d.fy + (e.clientY - d.y) / r.height) } });
  };
  const guideH = g.box ? g.figureCm / g.box.h : null;

  return (
    <div ref={ref} className="stage ghost-view" onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}>
      {view === "preview" && g.backdropId && <MediaView id={g.backdropId} fit="fill" className="ghost-backdrop" />}
      <GhostFigure g={g} output={view === "output"} />
      {view === "preview" && !perform && guideH && (
        <div className="fig-guide" style={{ left: `${g.fig.x * 100}%`, top: `${g.fig.y * 100}%`, height: `${guideH * 100}%` }}>
          <span>{g.figureCm} cm figure</span>
        </div>
      )}
      {!perform && <div className="view-tag">{view === "output" ? "Phone output — lay the phone screen-up under the pane" : "Preview — how the viewer sees it"}</div>}
    </div>
  );
}
