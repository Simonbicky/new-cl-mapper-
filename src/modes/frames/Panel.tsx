import { MediaPicker } from "../../media/MediaPicker";
import { Btn, Group, NumberIn, Row, Seg, Slider, Toggle } from "../../shell/ui";
import type { FramesState, Quad, Surface, SurfaceKind } from "../../store/session";
import type { ModeProps } from "../types";
import { addSurface, blank, makeSurface, threeFrames } from "./model";

const SHAPES: { id: SurfaceKind; label: string; icon: string }[] = [
  { id: "frame", label: "Frame", icon: "M5 3h14v18H5z M8 6h8v12H8z" },
  { id: "rect", label: "Rectangle", icon: "M3 6h18v12H3z" },
  { id: "circle", label: "Circle", icon: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18" },
  { id: "triangle", label: "Triangle", icon: "M12 3l9 18H3z" },
];
const CORNER = ["Top left", "Top right", "Bottom right", "Bottom left"];

export function FramesPanel({ session, update, advanced, toast }: ModeProps) {
  const f = session.frames;
  const set = (p: Partial<FramesState>) => update({ frames: { ...f, ...p } });
  const sel = f.surfaces.find((s) => s.id === f.sel);
  const patch = (p: Partial<Surface>) => sel && set({ surfaces: f.surfaces.map((s) => (s.id === sel.id ? { ...s, ...p } : s)) });
  const idx = sel ? f.surfaces.indexOf(sel) : -1;
  const reorder = (to: number) => {
    if (!sel || to < 0 || to >= f.surfaces.length) return;
    const list = f.surfaces.filter((s) => s.id !== sel.id);
    list.splice(to, 0, sel);
    set({ surfaces: list });
  };
  const nudge = (dx: number, dy: number) => {
    if (!sel || sel.locked) return;
    const step = 1 / 1000; // ~1 px on a 1024-wide projector
    const corners = sel.corners.map((c, i) => (f.selCorner === undefined || f.selCorner === i ? { x: c.x + dx * step, y: c.y + dy * step } : c)) as Quad;
    patch({ corners });
  };

  return (
    <>
      <Group title="Add" tip="Adds a shape to the stage. Drag its amber corner dots onto a real frame or object so the picture fits it exactly.">
        <div className="chip-grid">
          {SHAPES.map((s) => (
            <button key={s.id} className="chip" onClick={() => { const next = addSurface(f, s.id); set({ ...next, sel: next.surfaces.at(-1)!.id }); }}>
              <svg viewBox="0 0 24 24"><path d={s.icon} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>{s.label}
            </button>
          ))}
        </div>
      </Group>

      {sel ? (
        <>
          <Group title={sel.name}>
            <p className="note">Drag the amber dots to fit the shape to your frame. Drag the middle to move it.</p>
            <MediaPicker value={sel.mediaId} onPick={(id) => patch({ mediaId: id })} toast={toast} />
            <Row label="Fit" tip="Fit shows the whole picture (may leave black bars). Fill covers the shape and trims the edges. Stretch squashes it to the shape."><Seg value={sel.fit} onChange={(v) => patch({ fit: v })} options={[{ id: "fit", label: "Fit" }, { id: "fill", label: "Fill" }, { id: "stretch", label: "Stretch" }]} /></Row>
            <Slider label="Opacity" tip="How see-through this shape is. Lower it to fade a video or layer shapes." value={sel.opacity} min={0} max={1} onChange={(v) => patch({ opacity: v })} format={(v) => `${Math.round(v * 100)}%`} />
          </Group>
          {advanced && (
            <Group title="Advanced">
              <Row label="Name"><input className="name-in" value={sel.name} onChange={(e) => patch({ name: e.target.value })} /></Row>
              <Slider label="Brightness" tip="Brighten or dim this shape only — useful when one frame sits further from the projector." value={sel.brightness} min={0} max={2} onChange={(v) => patch({ brightness: v })} format={(v) => `${Math.round(v * 100)}%`} />
              <Row label="Blend" tip="Screen makes black see-through so only bright parts show — best for ghosts layered over other shapes."><Seg value={sel.blend} onChange={(v) => patch({ blend: v })} options={[{ id: "normal", label: "Normal" }, { id: "screen", label: "Screen" }]} /></Row>
              <Toggle label="Lock position" tip="Stops the shape moving by accident once it is lined up." value={sel.locked} onChange={(v) => patch({ locked: v })} />
              <div className="btns">
                <Btn onClick={() => reorder(idx + 1)} disabled={idx === f.surfaces.length - 1}>Bring forward</Btn>
                <Btn onClick={() => reorder(idx - 1)} disabled={idx === 0}>Send back</Btn>
                <Btn onClick={() => { const d = { ...makeSurface(sel.kind, sel.corners.map((c) => ({ x: c.x + 0.03, y: c.y + 0.03 })) as Quad, sel.name + " copy"), mediaId: sel.mediaId, fit: sel.fit }; set({ surfaces: [...f.surfaces, d], sel: d.id }); }}>Duplicate</Btn>
                <Btn kind="danger" onClick={() => set({ surfaces: f.surfaces.filter((s) => s.id !== sel.id), sel: undefined })}>Delete</Btn>
              </div>
              <h3>Fine-tune {f.selCorner === undefined ? "whole shape" : CORNER[f.selCorner]}</h3>
              <Row label="Move" tip="Pick one corner (or All), then use the arrows to nudge it a pixel at a time onto the real frame."><Seg value={f.selCorner === undefined ? "all" : String(f.selCorner)} onChange={(v) => set({ selCorner: v === "all" ? undefined : +v })}
                options={[{ id: "all", label: "All" }, ...CORNER.map((c, i) => ({ id: String(i), label: c.replace("Top ", "T").replace("Bottom ", "B").replace("left", "L").replace("right", "R") }))]} /></Row>
              <div className="nudge">
                <span /><button onClick={() => nudge(0, -1)} aria-label="Nudge up">↑</button><span />
                <button onClick={() => nudge(-1, 0)} aria-label="Nudge left">←</button><span /><button onClick={() => nudge(1, 0)} aria-label="Nudge right">→</button>
                <span /><button onClick={() => nudge(0, 1)} aria-label="Nudge down">↓</button><span />
              </div>
              {sel.corners.map((c, i) => (
                <div key={i} className="row"><span className="row-label">{CORNER[i]}</span>
                  <span className="row-ctl">
                    <NumberIn label="" value={c.x * 100} step={0.1} unit="%" onChange={(v) => patch({ corners: sel.corners.map((k, j) => (j === i ? { ...k, x: v / 100 } : k)) as Quad })} />
                    <NumberIn label="" value={c.y * 100} step={0.1} unit="%" onChange={(v) => patch({ corners: sel.corners.map((k, j) => (j === i ? { ...k, y: v / 100 } : k)) as Quad })} />
                  </span>
                </div>
              ))}
            </Group>
          )}
        </>
      ) : (
        <p className="note">{f.surfaces.length ? "Tap a shape on the stage to edit it." : "Add a shape, then upload a video or photo onto it."}</p>
      )}

      <Group title="Show">
        <Toggle label="Blackout" tip="Turns the whole output black instantly — handy between pieces." value={f.blackout} onChange={(v) => set({ blackout: v })} />
        {advanced && <Toggle label="Test pattern" tip="Shows a grid with each shape's name, so you can line the corners up with the projector." value={f.test} onChange={(v) => set({ test: v })} />}
        <div className="btns">
          <Btn onClick={() => { if (!f.surfaces.length || confirm("Replace with three frames?")) set({ ...threeFrames(), sel: undefined }); }}>Start with 3 frames</Btn>
          <Btn onClick={() => { if (!f.surfaces.length || confirm("Clear every shape?")) set({ ...blank() }); }}>Clear stage</Btn>
        </div>
      </Group>
    </>
  );
}
