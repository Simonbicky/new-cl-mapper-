import { SpreadButton } from "./SpreadButton";
import { useEffect, useState } from "react";
import { Btn, Group, NumberIn, Row, Seg, Slider, Toggle } from "../../shell/ui";
import type { Cell, Content, FramesState, Quad, Surface, SurfaceKind } from "../../store/session";
import type { ModeProps } from "../types";
import { ContentEditor, LayoutGrid, LayoutIcon, MaskEditor, ShapeGrid, ShapeIcon, Swatches } from "./Editors";
import { applyLayout, LAYOUTS, surfaceContent } from "./layouts";
import { BackgroundGroup } from "./BackgroundGroup";
import { addSurface, blank, BOX_LOOKS, dressBox, keepBox, nudgeShape } from "./model";
import { PictureTools, ShapeTools } from "./ArrangeTools";
import { ShapesList } from "./ShapesList";
import { Pic } from "../../shell/Pic";
import { addSolid, frontOf, SOLIDS } from "./solids";
import { stageAspect } from "../../live/projector";
import { MicButton, TapButton } from "../fx/Panel";
import { shapeLabel } from "./shapes";
import { makeMesh, meshCorners } from "./mesh";
import { setCorners } from "./warp";
import { RealSizeGroup, FitToSize, MeasureGroup, ResizeRow } from "./SizeGroup";
import { scaleAll, scaleSurface, toTrueSize } from "./sizing";
import { LineUpGroup } from "./LineUpGroup";
import { CameraSnap } from "./CameraSnap";
import { isAway } from "../../store/db";
import { isBackground, isBuiltIn } from "../../media/library";
import { LoopAllToggle } from "../../media/useLoops";

const CORNER = ["Top left", "Top right", "Bottom right", "Bottom left"];

export function FramesPanel(props: ModeProps) {
  const { session, update, advanced, toast } = props;
  const f = session.frames;
  const set = (p: Partial<FramesState>) => update({ frames: { ...f, ...p } });
  const sel = f.surfaces.find((s) => s.id === f.sel);
  const section = props.section ?? "more";
  // a newly picked shape or tool: jump back to the top so its settings are in view
  useEffect(() => { document.querySelector(".sheet-body")?.scrollTo({ top: 0, behavior: "smooth" }); }, [f.sel, section]);
  const replace = (next: Surface) => set({ surfaces: keepBox(f.surfaces, f.surfaces.map((s) => (s.id === next.id ? next : s))) });
  const patch = (p: Partial<Surface>) => sel && replace({ ...sel, ...p });
  const cellIdx = sel?.cells?.findIndex((c) => c.id === f.selCell) ?? -1;
  const cell = sel?.cells?.[cellIdx];
  const patchCell = (p: Partial<Cell>) => sel?.cells && cell && patch({ cells: sel.cells.map((c) => (c.id === cell.id ? { ...c, ...p } : c)) });
  const addOne = (kind: SurfaceKind, layout?: string) => { const next = addSurface(f, kind, layout, stageAspect()); set({ ...next, selCorner: undefined, sel: next.surfaces.at(-1)!.id, selCell: next.surfaces.at(-1)!.cells?.[0]?.id, selMask: undefined }); props.peekSheet?.(); };

  const nudge = (dx: number, dy: number) => sel && replace(nudgeShape(sel, f.selCorner, dx, dy));

  // what the content editor is changing: one window, or the whole shape
  const target: { label: string; content: Content; set: (c: Content) => void } | null = !sel ? null
    : sel.cells ? (cell ? { label: `Window ${cellIdx + 1}`, content: cell.content, set: (content) => patchCell({ content }) } : null)
    : { label: "Whole shape", content: surfaceContent(sel), set: (content) => patch({ content, mediaId: content.mediaId, fit: content.fit ?? sel.fit,
        // a ghost going over a picture: let its black background disappear straight away
        ...(content.mediaId !== sel.content?.mediaId && isBuiltIn(content.mediaId) && !isBackground(content.mediaId) && f.bg && f.bg.kind !== "none" ? { blend: "screen" as const } : {}) }) };

  const drawOwn = () => { if (f.shapeDraft) return set({ shapeDraft: undefined }); set({ shapeDraft: [], sel: undefined, selCell: undefined, selMask: undefined }); props.closeSheet?.(); };
  const [snapping, setSnapping] = useState(false);
  const addBlock = (
      <>
      <Group title="Start with" tip="Drag a shape's amber corner dots onto a real object so the picture fits it exactly. Camera Snap photographs a real frame and fits a shape to its corners.">
        <div className="chip-grid start">
          <button className="chip" onClick={() => addOne("rect")}><ShapeIcon id="rect" />Rectangle</button>
          <button className="chip" onClick={() => addOne("circle")}><ShapeIcon id="circle" />Circle</button>
          <button className="chip" onClick={() => setSnapping(true)}><Pic id="camera" size={24} />Camera Snap</button>
        </div>
      </Group>
      <Group title="3D shapes" tip="Drag each dot onto the same corner of the real thing. Sides that share a corner move together, and dragging a side moves the lot. On a drum or cake, drag a dot on the top oval to match how far down you're looking. Each cake tier moves by itself.">
        <div className="chip-grid start">{SOLIDS.map((o) => <button key={o.id} className="chip" onClick={() => { const next = addSolid(f, o.id, stageAspect()); set({ ...next, sel: frontOf(next.surfaces.slice(f.surfaces.length)).id, selCell: undefined, selMask: undefined, selCorner: undefined }); props.peekSheet?.(); }}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden><path d={o.icon} /></svg>{o.label}</button>)}</div>
      </Group>
      {!isAway() && <Group><RealSizeGroup toast={toast} onMeasure={() => { set({ ruler: true, sel: undefined, selCorner: undefined, selCell: undefined, selMask: undefined }); props.closeSheet?.(); }} surfaces={f.surfaces} onAdd={(list) => { set({ surfaces: [...f.surfaces, ...list], sel: list[0].id, selCell: undefined, selMask: undefined, selCorner: undefined }); props.peekSheet?.(); }} /></Group>}
      <Group><details className="more"><summary>More shapes</summary>
        <div className="chip-grid small">
          <button className={`chip ${f.shapeDraft ? "on" : ""}`} onClick={drawOwn}>
            <svg viewBox="0 0 24 24" width="24" height="24"><path d="M4 18l4-12 9 3 3 9z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" /></svg>{f.shapeDraft ? "Stop drawing" : "Draw your own"}
          </button>
        </div>
        <ShapeGrid skip={["rect", "circle"]} onPick={(k) => addOne(k)} />
      </details>
      <details className="more"><summary>Frames and windows</summary>
        <p className="note">A picture frame, or one frame with several windows, each with its own picture, colour or effect.</p>
        <div className="chip-grid small">
          <button className="chip" onClick={() => addOne("frame")}><ShapeIcon id="frame" />Picture frame</button>
          {LAYOUTS.filter((l) => l.id !== "single").map((l) => (
            <button key={l.id} className="chip" onClick={() => addOne("rect", l.id)}><LayoutIcon id={l.id} />{l.label}</button>
          ))}
        </div>
      </details></Group>
      </>
  );

  if (f.ruler) return <MeasureGroup surfaces={f.surfaces} onCancel={() => { set({ ruler: undefined }); props.closeSheet?.(); }} onSave={(wall, resize) => {
    set({ ruler: undefined, ...(resize ? { surfaces: f.surfaces.map((s) => toTrueSize(s, wall)) } : {}) });
    props.closeSheet?.();
    toast(resize ? "Measured ✓ Your frames are now real size" : "Measured ✓ Frames you add by size now come out real size");
  }} />;

  return (
    <>
      {snapping && <CameraSnap f={f} set={set} toast={toast} onClose={(added) => { setSnapping(false); if (added) props.peekSheet?.(); }} />}
      {section === "add" && addBlock}
      {section === "backdrop" && <BackgroundGroup {...props} />}

      {section === "media" && sel && (
        <>
          {sel.box && <Group title="Whole 3D shape" tip="Changes every side together. Below, you can change just this side.">
            <div className="chip-grid tiny">{BOX_LOOKS.map((l) => <button key={l.name} className="chip" onClick={() => set({ surfaces: dressBox(f.surfaces, sel.box!, l.effects) })}>{l.name}</button>)}</div>
            <Row label="Colour"><label className="swatch" style={{ background: sel.content?.effects?.[0]?.color ?? "#ff3b6b" }}><input type="color" aria-label="Colour of the whole shape" value={sel.content?.effects?.[0]?.color ?? "#ff3b6b"} onChange={(e) => set({ surfaces: f.surfaces.map((s) => (s.box === sel.box && s.content?.effects ? { ...s, content: { ...s.content, effects: s.content.effects.map((x, i) => (i ? x : { ...x, color: e.target.value })) } } : s)) })} /></label></Row>
          </Group>}
          <Group title={target ? `Shows · ${target.label}` : "Shows"} tip="Media plays a clip or photo. Colour projects a solid colour or a blend. Effects are animated lighting and patterns. Off keeps it dark.">
            {sel.cells && <>
              <div className="grid-label">Choose a window</div>
              <div className="win-pick">
                {sel.cells.map((c, i) => <button key={c.id} className={`win ${c.id === f.selCell ? "on" : ""}`} onClick={() => set({ selCell: c.id })}>{i + 1}</button>)}
              </div>
            </>}
            {target ? <ContentEditor content={target.content} onChange={target.set} advanced={advanced} props={props} />
              : <p className="note">Tap a window on the stage, or pick one above, to choose what it shows.</p>}
            {target?.content.kind === "media" && target.content.mediaId && <Toggle label="See through the black" tip="Hides the black around a ghost, so it stands on whatever is behind it: a backdrop or another shape. Leave it off when projecting onto a real frame." value={sel.blend === "screen"} onChange={(v) => patch({ blend: v ? "screen" : "normal" })} />}
            {target?.content.kind === "media" && target.content.mediaId && <SpreadButton f={f} content={target.content} onChange={(surfaces) => { set({ surfaces }); toast("Spread out. Each shape now runs behind the one to its left."); }} />}
            {target && f.surfaces.length > 1 && (
              <div className="btns"><Btn onClick={() => {
                const c = JSON.parse(JSON.stringify(target.content)) as Content;
                set({ surfaces: f.surfaces.map((s) => (s.cells ? { ...s, cells: s.cells.map((k) => ({ ...k, content: JSON.parse(JSON.stringify(c)) })) } : { ...s, content: JSON.parse(JSON.stringify(c)), mediaId: c.mediaId })) });
                toast("Every shape now shows the same thing");
              }}>Use this on every shape</Btn></div>
            )}
          </Group>

          {target && ((target.content.kind === "media" && target.content.mediaId) || (target.content.kind === "effects" && !!target.content.effects?.length && !target.content.effects.some((e) => e.id === "band" || e.id === "words"))) && <PictureTools content={target.content} onChange={target.set} />}

          <Group title="Windows" tip="Split this shape into several windows, each with its own picture, colour or effect. The space around them is the mount.">
            <details className="more" open={!!sel.cells}>
              <summary>Layout: {LAYOUTS.find((l) => l.id === (sel.layout ?? "single"))?.label}</summary>
              <LayoutGrid value={sel.layout} onPick={(id) => { const next = applyLayout(sel, id); set({ surfaces: f.surfaces.map((s) => (s.id === next.id ? next : s)), selCell: next.cells?.[0]?.id }); }} />
            </details>
            {sel.cells && <>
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

        </>
      )}

      {section === "warp" && sel && (
        <>
          <ShapeTools f={f} sel={sel} set={(p) => set(p)} />
          <Group>
            <p className="note">Drag the amber dots to fit the shape to your frame. Drag the middle to move it.{sel.cells ? " Tap a window to choose what it shows." : ""}</p>
            <details className="more">
              <summary><ShapeIcon id={sel.outline ? "chevron" : sel.kind} size={18} /> Shape: {sel.outline ? "Your own" : shapeLabel(sel.kind)}</summary>
              <div className="chip-grid small"><button className={`chip ${sel.kind === "frame" && !sel.outline ? "on" : ""}`} onClick={() => patch({ kind: "frame", outline: undefined })}><ShapeIcon id="rect" />Picture frame</button></div>
              <ShapeGrid value={sel.outline ? undefined : sel.kind} onPick={(kind) => patch({ kind, outline: undefined })} />
            </details>
            <ResizeRow label="Whole shape" tip="Changes the size of the whole shape and its picture together, keeping any warp. On the stage you can also drag the ⤢ button, or pinch with two fingers." disabled={sel.locked} onScale={(k) => replace(scaleSurface(sel, k))} />
            {!isAway() && <FitToSize s={sel} onChange={replace} />}
            {!sel.round && <><Row label="Mesh warp" tip="For curved or uneven surfaces (a pillar, an arch, a drum, a bumpy wall). Adds a grid of points you drag to bend the picture onto the surface. Off uses the 4 corners.">
              <Seg value={sel.mesh ? String(sel.mesh.cols + 1) : "off"} onChange={(v) => patch(v === "off" ? { mesh: undefined, corners: sel.mesh ? meshCorners(sel.mesh) : sel.corners } : { mesh: makeMesh(sel.mesh ? meshCorners(sel.mesh) : sel.corners, +v) })}
                options={[{ id: "off", label: "Off" }, { id: "3", label: "3×3" }, { id: "4", label: "4×4" }, { id: "5", label: "5×5" }]} />
            </Row>
            {sel.mesh && <p className="note">Drag the grid dots to bend the picture. The edges curve smoothly between dots. Changing the grid size starts a fresh, flat grid.</p>}</>}
          </Group>
          {advanced && (
            <Group>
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
                    <NumberIn label="" value={c.x * 100} step={0.1} unit="%" onChange={(v) => replace(setCorners(sel, sel.corners.map((k, j) => (j === i ? { ...k, x: v / 100 } : k)) as Quad))} />
                    <NumberIn label="" value={c.y * 100} step={0.1} unit="%" onChange={(v) => replace(setCorners(sel, sel.corners.map((k, j) => (j === i ? { ...k, y: v / 100 } : k)) as Quad))} />
                  </span>
                </div>
              ))}
            </Group>
          )}
        </>
      )}

      {section === "mask" && sel && (
        <>
          <Group title="Masks" tip="Masks hide part of the picture (Hide inside) or cut it to a shape (Keep only inside). Soft edge fades the cut.">
            <MaskEditor masks={sel.masks ?? []} selMask={f.selMask} drafting={!!f.maskDraft} advanced={advanced}
              onChange={(masks, select) => sel && set({ surfaces: f.surfaces.map((s) => (s.id === sel.id ? { ...s, masks } : s)), ...(select !== undefined ? { selMask: select ?? undefined, maskDraft: undefined } : {}) })} onSelect={(selMask) => set({ selMask, maskDraft: undefined })}
              onDraw={(on) => { set({ maskDraft: on ? [] : undefined, selMask: undefined, selCorner: undefined }); if (on) props.closeSheet?.(); }} />
          </Group>

        </>
      )}

      {section === "look" && sel && (
        <>
          <Group title="Look">
            <Slider label="Opacity" tip="How see-through this shape is. Lower it to fade a video or layer shapes." value={sel.opacity} min={0} max={1} onChange={(v) => patch({ opacity: v })} format={(v) => `${Math.round(v * 100)}%`} />
            <Slider label="Soft edges" tip="Fades the outside edge of the whole shape, so it melts into the wall instead of a hard line." value={sel.soft ?? 0} min={0} max={0.2} step={0.005} onChange={(v) => patch({ soft: v })} format={(v) => (v ? `${Math.round(v * 500)}%` : "Off")} />
            <Slider label="Brightness" tip="Brighten or dim this shape only. Useful when one frame sits further from the projector." value={sel.brightness} min={0} max={2} onChange={(v) => patch({ brightness: v })} format={(v) => `${Math.round(v * 100)}%`} />
            <Slider label="Contrast" tip="More makes dark parts darker and bright parts brighter. Helps a picture that looks washed out on the wall." value={sel.contrast ?? 1} min={0.4} max={2} onChange={(v) => patch({ contrast: v === 1 ? undefined : v })} format={(v) => `${Math.round(v * 100)}%`} />
            <Slider label="Saturation" tip="How strong the colours are. 0% is black and white." value={sel.saturation ?? 1} min={0} max={2} onChange={(v) => patch({ saturation: v === 1 ? undefined : v })} format={(v) => `${Math.round(v * 100)}%`} />
            <Slider label="Hue" tip="Turns every colour round the colour wheel." value={sel.hue ?? 0} min={-180} max={180} step={5} onChange={(v) => patch({ hue: v || undefined })} format={(v) => `${v}°`} />
            {advanced && <Row label="Blend" tip="Screen makes black see-through so only bright parts show — best for ghosts layered over other shapes."><Seg value={sel.blend} onChange={(v) => patch({ blend: v })} options={[{ id: "normal", label: "Normal" }, { id: "screen", label: "Screen" }]} /></Row>}
            <div className="btns"><Btn onClick={() => patch({ opacity: 1, soft: undefined, brightness: 1, contrast: undefined, saturation: undefined, hue: undefined })}>Put it all back</Btn></div>
          </Group>

        </>
      )}

      {section === "shapes" && <>
        <Group title="Front to back" tip="The top one is in front. Tap a name to pick that shape, and tap it again to rename it. Drag the dots to move it. The eye hides it, and the padlock stops it being moved by accident."><ShapesList f={f} set={set} /></Group>
        {f.surfaces.length > 1 && <Group title="Size · Everything"><ResizeRow label="All shapes" tip="Makes every shape on the map bigger or smaller together, with the gaps in scale. Locked shapes stay as they are." onScale={(k) => set({ surfaces: scaleAll(f.surfaces, k) })} /></Group>}
        {f.surfaces.length > 1 && <LineUpGroup f={f} set={set} closeSheet={props.closeSheet} />}
      </>}

      {section === "more" && <>
      <Group title="Show">
        <Toggle label="Line-up pattern" tip="Shows a grid with each shape's name, so you can line the corners up with the real thing. Turn it off before the show." value={f.test} onChange={(v) => set({ test: v })} />
        <Toggle label="Snap & guides" tip="Corners click onto other shapes' corners, the stage edges and the centre lines, with a guide line to show it. Turn off for free placement." value={session.snap !== false} onChange={(v) => update({ snap: v })} />
        <LoopAllToggle />
        <div className="btns">
          {sel && props.openTool && <Btn onClick={() => props.openTool!("shapes")}>All shapes</Btn>}
          {props.hideTools && <Btn onClick={props.hideTools}>Hide tools</Btn>}
          <Btn onClick={() => { if (!f.surfaces.length || confirm("Clear every shape?")) set({ ...blank() }); }}>Clear stage</Btn>
        </div>
      </Group>
        <Group title="Beat" tip="Tap along with the drummer to set the speed of effects, or let them follow the band through the phone's mic.">
          <div className="btns"><TapButton {...props} /><MicButton toast={toast} /></div>
        </Group>
      </>}
    </>
  );
}
