import { useEffect } from "react";
import { Btn, Group, NumberIn, Row, Seg, Slider, Toggle } from "../../shell/ui";
import type { Cell, Content, FramesState, Quad, Surface, SurfaceKind } from "../../store/session";
import type { ModeProps } from "../types";
import { ContentEditor, LayoutGrid, LayoutIcon, MaskEditor, ShapeGrid, ShapeIcon, Swatches } from "./Editors";
import { applyLayout, LAYOUTS, surfaceContent } from "./layouts";
import { addSurface, blank, duplicate, threeFrames } from "./model";
import { makeSurface, rect } from "./model";
import { shapeLabel } from "./shapes";
import { makeMesh, meshCorners } from "./mesh";

const QUICK: SurfaceKind[] = ["frame", "rect", "circle", "triangle", "arch", "star", "heart", "hexagon"];
const CORNER = ["Top left", "Top right", "Bottom right", "Bottom left"];

export function FramesPanel(props: ModeProps) {
  const { session, update, advanced, toast } = props;
  const f = session.frames;
  const set = (p: Partial<FramesState>) => update({ frames: { ...f, ...p } });
  const sel = f.surfaces.find((s) => s.id === f.sel);
  // a newly picked shape: jump back to the top so its settings are in view
  useEffect(() => { if (f.sel) document.querySelector(".sheet-body")?.scrollTo({ top: 0, behavior: "smooth" }); }, [f.sel]);
  const replace = (next: Surface) => set({ surfaces: f.surfaces.map((s) => (s.id === next.id ? next : s)) });
  const patch = (p: Partial<Surface>) => sel && replace({ ...sel, ...p });
  const idx = sel ? f.surfaces.indexOf(sel) : -1;
  const cellIdx = sel?.cells?.findIndex((c) => c.id === f.selCell) ?? -1;
  const cell = sel?.cells?.[cellIdx];
  const patchCell = (p: Partial<Cell>) => sel?.cells && cell && patch({ cells: sel.cells.map((c) => (c.id === cell.id ? { ...c, ...p } : c)) });
  const addOne = (kind: SurfaceKind, layout?: string) => { const next = addSurface(f, kind, layout); set({ ...next, sel: next.surfaces.at(-1)!.id, selCell: next.surfaces.at(-1)!.cells?.[0]?.id, selMask: undefined }); };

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
    // a mesh moves as a whole
    patch(sel.mesh ? { corners: sel.corners.map((c) => ({ x: c.x + dx * step, y: c.y + dy * step })) as Quad, mesh: { ...sel.mesh, pts: sel.mesh.pts.map((p) => ({ x: p.x + dx * step, y: p.y + dy * step })) } } : { corners });
  };

  // what the content editor is changing: one window, or the whole shape
  const target: { label: string; content: Content; set: (c: Content) => void } | null = !sel ? null
    : sel.cells ? (cell ? { label: `Window ${cellIdx + 1}`, content: cell.content, set: (content) => patchCell({ content }) } : null)
    : { label: "Whole shape", content: surfaceContent(sel), set: (content) => patch({ content, mediaId: content.mediaId, fit: content.fit ?? sel.fit }) };

  const addBlock = (
      <Group title="Add" tip="Adds a shape to the stage. Drag its amber corner dots onto a real frame or object so the picture fits it exactly.">
        <div className="chip-grid small">
          {QUICK.map((k) => <button key={k} className="chip" onClick={() => addOne(k)}><ShapeIcon id={k} />{shapeLabel(k)}</button>)}
          <button className={`chip ${f.shapeDraft ? "on" : ""}`} onClick={() => { if (f.shapeDraft) return set({ shapeDraft: undefined }); set({ shapeDraft: [], sel: undefined, selCell: undefined, selMask: undefined }); props.closeSheet?.(); toast("Tap each corner of your shape on the stage, then tap the first dot to finish"); }}>
            <svg viewBox="0 0 24 24" width="24" height="24"><path d="M4 18l4-12 9 3 3 9z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" /></svg>{f.shapeDraft ? "Stop drawing" : "Draw your own"}
          </button>
        </div>
        <details className="more">
          <summary>All shapes</summary>
          <ShapeGrid onPick={(k) => addOne(k)} />
        </details>
        <details className="more">
          <summary>Frames with several windows</summary>
          <p className="note">One frame you map once, with a separate picture in each window. Good for multi-aperture photo frames.</p>
          <div className="chip-grid small">
            {LAYOUTS.filter((l) => l.id !== "single").map((l) => (
              <button key={l.id} className="chip" onClick={() => addOne("rect", l.id)}><LayoutIcon id={l.id} />{l.label}</button>
            ))}
          </div>
        </details>
      </Group>
  );

  const template = (surfaces: Surface[]) => set({ ...blank(), surfaces, sel: undefined, selCell: undefined, selMask: undefined });
  const fromLayout = (layout: string, name: string) => { const s = applyLayout(makeSurface("rect", rect(0.2, 0.2, 0.6, 0.55), name), layout); return [s]; };

  return (
    <>
      {!f.surfaces.length && (
        <Group title="Start" tip="Start from a blank stage and add shapes, or pick a ready-made starting point.">
          <div className="chip-grid small">
            <button className="chip feature" onClick={() => update({ mode: "railway" })}><svg viewBox="0 0 24 24"><path d="M6 21l3-18M18 21l-3-18M7 16h10M8 10h8M9 5h6" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>Railway Walk</button>
            <button className="chip" onClick={() => template(threeFrames().surfaces)}><LayoutIcon id="3-across" />3 frames</button>
            <button className="chip" onClick={() => template(fromLayout("collage", "Collage frame"))}><LayoutIcon id="collage" />Collage frame</button>
            <button className="chip" onClick={() => template(fromLayout("church-3", "Church windows"))}><LayoutIcon id="church-3" />Church windows</button>
          </div>
          <p className="note">Or add your own shapes below.</p>
        </Group>
      )}
      {sel ? <details className="more add-more"><summary>＋ Add another shape</summary>{addBlock}</details> : addBlock}

      {sel ? (
        <>
          <Group title={sel.name}>
            <p className="note">Drag the amber dots to fit the shape to your frame. Drag the middle to move it.{sel.cells ? " Tap a window to choose what it shows." : ""}</p>
            <details className="more">
              <summary><ShapeIcon id={sel.outline ? "chevron" : sel.kind} size={18} /> Shape: {sel.outline ? "Your own" : shapeLabel(sel.kind)}</summary>
              <div className="chip-grid small"><button className={`chip ${sel.kind === "frame" && !sel.outline ? "on" : ""}`} onClick={() => patch({ kind: "frame", outline: undefined })}><ShapeIcon id="rect" />Picture frame</button></div>
              <ShapeGrid value={sel.outline ? undefined : sel.kind} onPick={(kind) => patch({ kind, outline: undefined })} />
            </details>
            <Row label="Mesh warp" tip="For curved or uneven surfaces (a pillar, an arch, a drum, a bumpy wall). Adds a grid of points you drag to bend the picture onto the surface. Off uses the 4 corners.">
              <Seg value={sel.mesh ? String(sel.mesh.cols + 1) : "off"} onChange={(v) => patch(v === "off" ? { mesh: undefined, corners: sel.mesh ? meshCorners(sel.mesh) : sel.corners } : { mesh: makeMesh(sel.mesh ? meshCorners(sel.mesh) : sel.corners, +v) })}
                options={[{ id: "off", label: "Off" }, { id: "3", label: "3×3" }, { id: "4", label: "4×4" }, { id: "5", label: "5×5" }]} />
            </Row>
            {sel.mesh && <p className="note">Drag the grid dots to bend the picture. The edges curve smoothly between dots. Changing the grid size starts a fresh, flat grid.</p>}
          </Group>

          <Group title="Windows" tip="Split this shape into several windows, each with its own picture, colour or effect. The space around them is the mount.">
            <details className="more" open={!!sel.cells}>
              <summary>Layout: {LAYOUTS.find((l) => l.id === (sel.layout ?? "single"))?.label}</summary>
              <LayoutGrid value={sel.layout} onPick={(id) => { const next = applyLayout(sel, id); set({ surfaces: f.surfaces.map((s) => (s.id === next.id ? next : s)), selCell: next.cells?.[0]?.id }); }} />
            </details>
            {sel.cells && <>
              <div className="grid-label">Choose a window</div>
              <div className="win-pick">
                {sel.cells.map((c, i) => <button key={c.id} className={`win ${c.id === f.selCell ? "on" : ""}`} onClick={() => set({ selCell: c.id })}>{i + 1}</button>)}
              </div>
              <Slider label="Mount" tip="How wide the border round the windows is." value={sel.margin ?? 0.05} min={0} max={0.25} step={0.005} onChange={(v) => replace(applyLayout(sel, sel.layout!, v, sel.gap))} format={(v) => `${Math.round(v * 100)}%`} />
              <Slider label="Gap" tip="Space between windows." value={sel.gap ?? 0.04} min={0} max={0.15} step={0.005} onChange={(v) => replace(applyLayout(sel, sel.layout!, sel.margin, v))} format={(v) => `${Math.round(v * 100)}%`} />
              <div className="grid-label">Mount colour</div>
              <Swatches value={sel.mat} allowNone onPick={(mat) => patch({ mat })} />
              {cell && <details className="more">
                <summary><ShapeIcon id={cell.shape} size={18} /> Window {cellIdx + 1} shape: {shapeLabel(cell.shape)}</summary>
                <ShapeGrid value={cell.shape} onPick={(shape) => patchCell({ shape })} />
              </details>}
            </>}
          </Group>

          <Group title={target ? `Shows · ${target.label}` : "Shows"} tip="Media plays a clip or photo. Colour projects a solid colour or a blend. Effects are animated lighting and patterns. Off keeps it dark.">
            {target ? <ContentEditor content={target.content} onChange={target.set} advanced={advanced} props={props} />
              : <p className="note">Tap a window on the stage, or pick one above, to choose what it shows.</p>}
            {target && f.surfaces.length > 1 && (
              <div className="btns"><Btn onClick={() => {
                const c = JSON.parse(JSON.stringify(target.content)) as Content;
                set({ surfaces: f.surfaces.map((s) => (s.cells ? { ...s, cells: s.cells.map((k) => ({ ...k, content: JSON.parse(JSON.stringify(c)) })) } : { ...s, content: JSON.parse(JSON.stringify(c)), mediaId: c.mediaId })) });
                toast("Every shape now shows the same thing");
              }}>Use this on every shape</Btn></div>
            )}
          </Group>

          <Group title="Masks" tip="Masks hide part of the picture (Hide inside) or cut it to a shape (Keep only inside). Soft edge fades the cut.">
            <MaskEditor masks={sel.masks ?? []} selMask={f.selMask} drafting={!!f.maskDraft} advanced={advanced}
              onChange={(masks, select) => sel && set({ surfaces: f.surfaces.map((s) => (s.id === sel.id ? { ...s, masks } : s)), ...(select !== undefined ? { selMask: select ?? undefined, maskDraft: undefined } : {}) })} onSelect={(selMask) => set({ selMask, maskDraft: undefined })}
              onDraw={(on) => set({ maskDraft: on ? [] : undefined, selMask: undefined })} />
          </Group>

          <Group title="Look">
            <Slider label="Opacity" tip="How see-through this shape is. Lower it to fade a video or layer shapes." value={sel.opacity} min={0} max={1} onChange={(v) => patch({ opacity: v })} format={(v) => `${Math.round(v * 100)}%`} />
            <Slider label="Soft edges" tip="Fades the outside edge of the whole shape, so it melts into the wall instead of a hard line." value={sel.soft ?? 0} min={0} max={0.2} step={0.005} onChange={(v) => patch({ soft: v })} format={(v) => (v ? `${Math.round(v * 500)}%` : "Off")} />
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
                <Btn onClick={() => { const d = duplicate(sel); set({ surfaces: [...f.surfaces, d], sel: d.id, selCell: d.cells?.[0]?.id, selMask: undefined }); }}>Duplicate</Btn>
                <Btn kind="danger" onClick={() => set({ surfaces: f.surfaces.filter((s) => s.id !== sel.id), sel: undefined, selCell: undefined, selMask: undefined })}>Delete</Btn>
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
        <Toggle label="Snap & guides" tip="Corners click onto other shapes' corners, the stage edges and the centre lines, with a guide line to show it. Turn off for free placement." value={session.snap !== false} onChange={(v) => update({ snap: v })} />
        {advanced && <Toggle label="Test pattern" tip="Shows a grid with each shape's name, so you can line the corners up with the projector." value={f.test} onChange={(v) => set({ test: v })} />}
        <div className="btns">
          <Btn onClick={() => { if (!f.surfaces.length || confirm("Replace with three frames?")) set({ ...threeFrames(), sel: undefined, selCell: undefined, selMask: undefined }); }}>Start with 3 frames</Btn>
          <Btn onClick={() => { if (!f.surfaces.length || confirm("Clear every shape?")) set({ ...blank() }); }}>Clear stage</Btn>
        </div>
      </Group>
    </>
  );
}

