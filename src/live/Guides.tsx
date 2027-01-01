import type { Session } from "../store/session";
import { surfaceOutline } from "../modes/frames/warp";

/** Outlines for lining up with the wall, and dots on the shape being edited. */
export function Guides({ s }: { s: Session }) {
  const { surfaces, sel, selCorner } = s.frames, picked = surfaces.find((x) => x.id === sel);
  return (
    <div className="wall-guides">
      <svg viewBox="0 0 1 1" preserveAspectRatio="none">{surfaces.map((x) => <polygon key={x.id} className={x.id === sel ? "on" : ""} points={surfaceOutline(x).map((p) => `${p.x},${p.y}`).join(" ")} />)}</svg>
      {picked && (picked.mesh?.pts ?? picked.corners).map((c, i) => <i key={i} className={!picked.mesh && i === selCorner ? "on" : ""} style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%` }} />)}
    </div>
  );
}
