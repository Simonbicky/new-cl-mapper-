// Top-down plan: drag the viewer, the ghost spot and the projector. The rest is placed for you.
import { useRef } from "react";
import type { GhostAuto } from "../../store/session";
import { cm, fromProjector, rig, spaceOf, type V2, type V3 } from "./auto";

export function Plan2D({ a, onChange, editing }: { a: GhostAuto; onChange: (a: GhostAuto) => void; editing: boolean }) {
  const s = spaceOf(a.space), r = rig(a);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<"viewer" | "ghost" | "projector" | null>(null);
  const { w, d } = s.room, pad = Math.max(w, d) * 0.08;
  const k = Math.max(w, d) / 22; // marker size
  // plan coordinates: x across, back of the room at the top
  const X = (p: { x: number }) => p.x + pad, Y = (p: { z: number }) => d - p.z + pad;
  const pts = (cs: (V3 | V2)[]) => cs.map((c) => `${X(c)},${Y(c)}`).join(" ");
  const toRoom = (e: React.PointerEvent): V2 => {
    const pt = svg.current!.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const q = pt.matrixTransform(svg.current!.getScreenCTM()!.inverse());
    return { x: Math.min(w, Math.max(0, q.x - pad)), z: Math.min(d, Math.max(0, d - (q.y - pad))) };
  };
  const start = (what: "viewer" | "ghost" | "projector") => (e: React.PointerEvent) => {
    if (!editing) return;
    e.stopPropagation();
    svg.current!.setPointerCapture(e.pointerId);
    drag.current = what;
  };
  const move = (e: React.PointerEvent) => {
    const what = drag.current;
    if (!what) return;
    const p = toRoom(e);
    if (what === "viewer") onChange({ ...a, viewer: p });
    else if (what === "ghost") onChange({ ...a, ghost: p });
    else onChange(fromProjector(a, p));
  };
  const end = () => { drag.current = null; };
  const g = r.ghost.base, mid = { x: (r.eye.x + g.x) / 2, z: (r.eye.z + g.z) / 2 };

  return (
    <svg ref={svg} className="ghost-plan-svg" viewBox={`0 0 ${w + pad * 2} ${d + pad * 2}`} preserveAspectRatio="xMidYMid meet"
      onPointerMove={move} onPointerUp={end} onPointerCancel={end} style={{ fontSize: k * 0.75 }}>
      <rect x={pad} y={pad} width={w} height={d} className={s.box ? "plan-table" : "plan-room"} />
      {s.stage && <rect x={pad} y={pad} width={w} height={d - s.stage.z0} className="plan-stage" />}
      {s.stage && <text x={pad + k * 0.4} y={pad + k} className="plan-lbl">Stage ({cm(s.stage.h)} high)</text>}
      {s.box && <rect x={X({ x: s.box.x - s.box.w / 2 })} y={Y({ z: s.box.z0 + s.box.d })} width={s.box.w} height={s.box.d} className="plan-box" />}
      {!s.box && <text x={pad + w / 2} y={d + pad * 1.75} textAnchor="middle" className="plan-lbl">Audience end · {w} × {d} m room</text>}
      {s.box && <text x={pad + w / 2} y={d + pad * 1.75} textAnchor="middle" className="plan-lbl">Table · box {s.box.w * 100} × {s.box.d * 100} cm</text>}

      <line x1={X(r.eye)} y1={Y(r.eye)} x2={X(g)} y2={Y(g)} className="plan-sight" />
      <text x={X(mid) + k * 0.6} y={Y(mid)} className="plan-lbl">{cm(r.dist)}</text>
      {r.projector && <polygon points={pts([r.projector.pos, r.source.corners[0], r.source.corners[1]])} className="plan-beam" />}
      {r.blocker && <polyline points={pts([r.blocker.corners[0], r.blocker.corners[1]])} className="plan-flat" />}
      <polyline points={pts([r.source.corners[0], r.source.corners[1], r.source.corners[2], r.source.corners[3]])} className="plan-src" />
      <polyline points={pts(r.kind === "side" ? [r.pane.corners[0], r.pane.corners[1]] : [r.pane.corners[0], r.pane.corners[1], r.pane.corners[2], r.pane.corners[3], r.pane.corners[0]])} className="plan-pane" />
      <polyline points={pts([r.ghost.corners[0], r.ghost.corners[1]])} className="plan-ghost-line" />

      {r.projector && (
        <g className={`plan-mark proj ${editing ? "drag" : ""}`} onPointerDown={start("projector")}>
          <circle cx={X(r.projector.pos)} cy={Y(r.projector.pos)} r={k * 1.6} className="hit" />
          <rect x={X(r.projector.pos) - k * 0.7} y={Y(r.projector.pos) - k * 0.5} width={k * 1.4} height={k} rx={k * 0.15} />
          <text x={X(r.projector.pos)} y={Y(r.projector.pos) + k * 1.6} textAnchor="middle">Projector</text>
        </g>
      )}
      {!s.box && (
        <g className={`plan-mark ghost ${editing ? "drag" : ""}`} onPointerDown={start("ghost")}>
          <circle cx={X(g)} cy={Y(g)} r={k * 1.6} className="hit" />
          <circle cx={X(g)} cy={Y(g)} r={k * 0.75} />
          <text x={X(g)} y={Y(g) - k * 1.1} textAnchor="middle">Ghost</text>
        </g>
      )}
      {s.box && <text x={X(g)} y={Y(g) - k * 0.8} textAnchor="middle" className="plan-lbl ghost-lbl">Ghost</text>}
      <g className={`plan-mark viewer ${editing ? "drag" : ""}`} onPointerDown={start("viewer")}>
        <circle cx={X(r.eye)} cy={Y(r.eye)} r={k * 1.6} className="hit" />
        <circle cx={X(r.eye)} cy={Y(r.eye)} r={k * 0.75} />
        <text x={X(r.eye)} y={Y(r.eye) + k * 1.7} textAnchor="middle">Viewer</text>
      </g>
    </svg>
  );
}
