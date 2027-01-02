import type { Content, FramesState, Surface } from "../../store/session";
import { stageAspect } from "../../live/projector";
import { Btn, Group, Row, Slider } from "../../shell/ui";
import { PLAIN, placeOf, withPlace, type Place } from "./place";
import { centreShape, fillPicture, flipShape, squareUp, turnShape } from "./turn";

const deg = (v: number) => `${Math.round(v)}°`;
const quarter = (v: number, by: number) => { const r = v + by; return r > 180 ? r - 360 : r <= -180 ? r + 360 : r; };

/** Turn, flip and place the whole shape, along with what it shows. */
export function ShapeTools({ f, sel, set }: { f: FramesState; sel: Surface; set: (p: Partial<FramesState>) => void }) {
  const a = stageAspect(), turn = sel.turn ?? 0, go = (surfaces: Surface[]) => set({ surfaces }), by = (d: number) => go(turnShape(f.surfaces, sel, d, a)), one = (next: Surface) => go(f.surfaces.map((s) => (s.id === next.id ? next : s)));
  if (sel.locked) return <Group title="Turn and place"><p className="note">This shape is locked. Unlock it in Shapes to move or turn it.</p></Group>;
  return (
    <Group title="Turn and place" tip="Turns and flips the shape and everything in it. You can also drag the round arrow beside a shape, or twist two fingers on it. To turn only the picture inside, use Media.">
      <Slider label="Turn" value={turn} min={-180} max={180} step={1} onChange={(v) => by(v - turn)} format={deg} />
      <div className="btns three"><Btn onClick={() => by(-90)}>↺ 90°</Btn><Btn onClick={() => by(90)}>↻ 90°</Btn><Btn disabled={!turn} onClick={() => by(-turn)}>Straighten</Btn></div>
      <div className="btns three"><Btn onClick={() => go(flipShape(f.surfaces, sel, "x"))}>⇄ Flip</Btn><Btn onClick={() => go(flipShape(f.surfaces, sel, "y"))}>⇅ Flip</Btn><Btn onClick={() => go(centreShape(f.surfaces, sel))}>Centre</Btn></div>
      {!sel.box && <div className="btns three two"><Btn onClick={() => one(fillPicture(sel))}>Fill the picture</Btn><Btn onClick={() => one(squareUp(sel, a))}>Undo the warp</Btn></div>}
    </Group>
  );
}

/** The same for what's inside: the shape stays lined up while its picture turns, moves and grows. */
export function PictureTools({ content, onChange }: { content: Content; onChange: (c: Content) => void }) {
  const p = placeOf(content), set = (x: Partial<Place>) => onChange(withPlace(content, x)), what = content.kind === "media" ? "picture" : "effect";
  return (
    <Group title={`Turn and crop the ${what}`} tip={`Changes the ${what} inside the shape. The shape itself stays where it is, so it's still lined up with the real thing.`}>
      <Slider label="Turn" value={p.turn} min={-180} max={180} step={1} onChange={(turn) => set({ turn: turn === -180 ? 180 : turn })} format={deg} />
      <div className="btns three"><Btn onClick={() => set({ turn: quarter(p.turn, -90) })}>↺ 90°</Btn><Btn onClick={() => set({ turn: quarter(p.turn, 90) })}>↻ 90°</Btn><Btn disabled={!content.place} onClick={() => set(PLAIN)}>Put it back</Btn></div>
      <Row label="Flip"><div className="btns three two"><Btn onClick={() => set({ flipX: !p.flipX })}>⇄ Sideways</Btn><Btn onClick={() => set({ flipY: !p.flipY })}>⇅ Upside down</Btn></div></Row>
      <Slider label="Zoom" tip="Bigger crops in on part of it. Smaller leaves black round the edge." value={p.zoom} min={0.25} max={4} step={0.05} onChange={(zoom) => set({ zoom })} format={(v) => `${Math.round(v * 100)}%`} />
      <Slider label="Left and right" value={p.x} min={-1} max={1} onChange={(x) => set({ x })} format={(v) => `${Math.round(v * 100)}%`} />
      <Slider label="Up and down" value={p.y} min={-1} max={1} onChange={(y) => set({ y })} format={(v) => `${Math.round(v * 100)}%`} />
    </Group>
  );
}
