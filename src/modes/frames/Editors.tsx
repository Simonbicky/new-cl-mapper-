// Pickers and editors used by the Frames panel: shapes, window layouts, what a shape shows, and masks.
import { useState } from "react";
import { ClipEditor } from "../../media/ClipEditor";
import { MediaPicker } from "../../media/MediaPicker";
import { isBuiltIn } from "../../media/library";
import { LIVE_ID } from "../../media/live";
import { Btn, Row, Seg, Slider, Toggle } from "../../shell/ui";
import type { ColourFill, Content, Effect, EffectId, Mask, ShapeId } from "../../store/session";
import type { ModeProps } from "../types";
import { EFFECTS, LOOKS, makeEffect } from "../fx/effects";
import { EffectRow, MicButton, TapButton } from "../fx/Panel";
import { colourCss, defaultColour } from "./Content";
import { LAYOUTS } from "./layouts";
import { makeMask, resizeMask } from "./masks";
import { polys, SHAPE_GROUPS, SHAPES, svgD } from "./shapes";

export function ShapeIcon({ id, size = 24 }: { id: string; size?: number }) {
  const pad = 2, s = size - pad * 2;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
      <path d={svgD(polys(id), (p) => ({ x: pad + p.x * s, y: pad + p.y * s }))} fill="currentColor" fillOpacity={0.22} fillRule="evenodd" stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round" />
    </svg>
  );
}

/** Shapes in their groups. `only` limits it to some groups. */
export function ShapeGrid({ value, onPick, only, skip }: { value?: string; onPick: (id: ShapeId) => void; only?: string[]; skip?: string[] }) {
  return (
    <>
      {SHAPE_GROUPS.filter((g) => !only || only.includes(g)).map((g) => (
        <div key={g}>
          <div className="grid-label">{g}</div>
          <div className="chip-grid small">
            {SHAPES.filter((s) => s.group === g && !skip?.includes(s.id)).map((s) => (
              <button key={s.id} className={`chip ${value === s.id ? "on" : ""}`} onClick={() => onPick(s.id)}><ShapeIcon id={s.id} />{s.label}</button>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

export function LayoutIcon({ id, size = 40 }: { id: string; size?: number }) {
  const L = LAYOUTS.find((l) => l.id === id)!;
  const cells = L.cells(0.07, 0.06);
  return (
    <svg viewBox="0 0 40 30" width={size} height={size * 0.75}>
      <rect x={0.5} y={0.5} width={39} height={29} rx={2} fill="none" stroke="currentColor" strokeWidth={1.2} />
      {(cells.length ? cells : [{ x: 0, y: 0, w: 1, h: 1, shape: "rect" as ShapeId }]).map((c, i) => (
        <path key={i} d={svgD(polys(c.shape ?? "rect"), (p) => ({ x: (c.x + p.x * c.w) * 40, y: (c.y + p.y * c.h) * 30 }))} fill="currentColor" fillOpacity={0.35} />
      ))}
    </svg>
  );
}

export function LayoutGrid({ value, onPick }: { value?: string; onPick: (id: string) => void }) {
  return (
    <div className="chip-grid small">
      {LAYOUTS.map((l) => (
        <button key={l.id} className={`chip ${(value ?? "single") === l.id ? "on" : ""}`} onClick={() => onPick(l.id)}><LayoutIcon id={l.id} />{l.label}</button>
      ))}
    </div>
  );
}

const PALETTE = ["#ffffff", "#fff3d6", "#f5b04c", "#ff5a1f", "#e5484d", "#ff2bd6", "#8e4ec6", "#3e63dd", "#00e5ff", "#46a758", "#ffe629", "#000000"];

export function Swatches({ value, onPick, allowNone }: { value?: string; onPick: (c: string) => void; allowNone?: boolean }) {
  return (
    <div className="swatches">
      {allowNone && <button className={`sw none ${value === "none" ? "on" : ""}`} onClick={() => onPick("none")} aria-label="No colour" />}
      {PALETTE.map((c) => <button key={c} className={`sw ${value === c ? "on" : ""}`} style={{ background: c }} onClick={() => onPick(c)} aria-label={c} />)}
      <label className="sw pick" aria-label="Any colour"><input type="color" value={value && value !== "none" ? value : "#ffffff"} onChange={(e) => onPick(e.target.value)} />＋</label>
    </div>
  );
}

function ColourEditor({ c, onChange }: { c: ColourFill; onChange: (c: ColourFill) => void }) {
  const set = (p: Partial<ColourFill>) => onChange({ ...c, ...p });
  return (
    <>
      <div className="colour-preview" style={{ background: colourCss(c) }} />
      <Row label="Style" tip="Solid: one colour. Fade: blends from one colour to another across the shape. Glow: one colour in the middle fading to the other at the edges.">
        <Seg value={c.style} onChange={(v) => set({ style: v })} options={[{ id: "solid", label: "Solid" }, { id: "linear", label: "Fade" }, { id: "radial", label: "Glow" }]} />
      </Row>
      <div className="grid-label">{c.style === "solid" ? "Colour" : c.style === "radial" ? "Middle colour" : "First colour"}</div>
      <Swatches value={c.a} onPick={(a) => set({ a })} />
      {c.style !== "solid" && <>
        <div className="grid-label">{c.style === "radial" ? "Edge colour" : "Second colour"}</div>
        <Swatches value={c.b} onPick={(b) => set({ b })} />
        <div className="btns"><Btn onClick={() => set({ a: c.b, b: c.a })}>⇄ Swap colours</Btn></div>
      </>}
      {c.style === "linear" && <Slider label="Direction" tip="Which way the fade runs across the shape." value={c.angle} min={0} max={360} step={15} unit="°" onChange={(v) => set({ angle: v })} />}
      <p className="note">To dim it without changing the colour, go to Look, turn on Advanced and use Brightness.</p>
    </>
  );
}

function EffectsEditor({ effects, onChange, advanced, props }: { effects: Effect[]; onChange: (e: Effect[]) => void; advanced: boolean; props: ModeProps }) {
  const [adding, setAdding] = useState(!effects.length);
  const groups = [...new Set(EFFECTS.map((e) => e.group))];
  const add = (id: EffectId) => { onChange([...effects, makeEffect(id, EFFECTS.find((x) => x.id === id)?.color ?? (id === "snow" || id === "starfield" || id === "sparkle" ? "#ffffff" : "#f5b04c"))]); setAdding(false); };
  return (
    <>
      {effects.map((e, i) => (
        <div key={i}>
          <EffectRow e={e} i={i} n={effects.length} advanced={advanced} toast={props.toast}
            onChange={(p) => onChange(effects.map((x, j) => (j === i ? { ...x, ...p } : x)))}
            onRemove={() => onChange(effects.filter((_, j) => j !== i))}
            onMove={(d) => { const l = [...effects]; [l[i], l[i + d]] = [l[i + d], l[i]]; onChange(l); }} />
          <p className="note fx-tip">{EFFECTS.find((x) => x.id === e.id)?.tip}</p>
        </div>
      ))}
      {adding ? (
        <div className="fx-library">
          {groups.map((g) => (
            <div key={g}>
              <div className="grid-label">{g}</div>
              <div className="chip-grid tiny">
                {EFFECTS.filter((x) => x.group === g && x.id !== "media").map((x) => <button key={x.id} className="chip" onClick={() => add(x.id)}>{x.label}</button>)}
              </div>
            </div>
          ))}
          <div className="grid-label">Ready-made looks</div>
          <div className="chip-grid tiny">
            {LOOKS.map((l) => <button key={l.name} className="chip" onClick={() => { onChange(l.effects()); setAdding(false); }}>{l.name}</button>)}
          </div>
          {effects.length > 0 && <div className="btns"><Btn onClick={() => setAdding(false)}>Cancel</Btn></div>}
        </div>
      ) : (
        <div className="btns"><Btn kind="primary" onClick={() => setAdding(true)}>＋ Add effect</Btn></div>
      )}
      <p className="note">Effects stack: each one mixes over the one above. They keep time with the tempo below.</p>
      <div className="btns"><TapButton {...props} /><MicButton toast={props.toast} /></div>
    </>
  );
}

/** Choose and edit what a shape or window shows. */
export function ContentEditor({ content, onChange, advanced, props }: { content: Content; onChange: (c: Content) => void; advanced: boolean; props: ModeProps }) {
  const set = (p: Partial<Content>) => onChange({ ...content, ...p });
  return (
    <>
      <Seg value={content.kind} onChange={(kind) => set({ kind, colour: content.colour ?? defaultColour(), effects: content.effects ?? [] })}
        options={[{ id: "media", label: "Media" }, { id: "colour", label: "Colour" }, { id: "effects", label: "Effects" }, { id: "none", label: "Off" }]} />
      {content.kind === "media" && <>
        <MediaPicker value={content.mediaId} onPick={(id) => set({ mediaId: id, ...(id && !content.mediaId && !isBuiltIn(id) && id !== LIVE_ID ? { fit: "fill" as const } : {}), /* their own clip covers the shape to begin with */ clip: id === content.mediaId ? content.clip : undefined })} toast={props.toast} hold={props.live && (() => { const { sel, selCell } = props.session.frames, { attach } = props.live!; return (id) => { if (!attach(id, sel, selCell)) props.toast("Saved in Your media. Pick a shape, then tap it there."); }; })} />
        <Row label="Fit" tip="Fit shows the whole picture (may leave black bars). Fill covers the shape and trims the edges. Stretch squashes it to the shape.">
          <Seg value={content.fit ?? "fill"} onChange={(v) => set({ fit: v })} options={[{ id: "fit", label: "Fit" }, { id: "fill", label: "Fill" }, { id: "stretch", label: "Stretch" }]} />
        </Row>
        {content.mediaId && <ClipEditor id={content.mediaId} clip={content.clip} onChange={(clip) => set({ clip })} />}
      </>}
      {content.kind === "colour" && <ColourEditor c={content.colour ?? defaultColour()} onChange={(colour) => set({ colour })} />}
      {content.kind === "effects" && <EffectsEditor effects={content.effects ?? []} onChange={(effects) => set({ effects })} advanced={advanced} props={props} />}
      {content.kind === "none" && <p className="note">Shows nothing (black), so this part stays dark.</p>}
    </>
  );
}

const MASK_SHAPES: ShapeId[] = ["rect", "circle", "triangle", "star", "heart", "rounded", "diamond", "arch"];

/** Masks: hide part of a shape, or keep only part of it. */
export function MaskEditor({ masks, selMask, drafting, onChange, onSelect, onDraw, advanced }: {
  masks: Mask[]; selMask?: string; drafting: boolean; advanced: boolean;
  /** New mask list, and optionally which mask to select next (null = none). One update, so nothing is lost. */
  onChange: (m: Mask[], select?: string | null) => void; onSelect: (id?: string) => void; onDraw: (on: boolean) => void;
}) {
  const [more, setMore] = useState(false);
  const sel = masks.find((m) => m.id === selMask);
  const patch = (p: Partial<Mask>) => sel && onChange(masks.map((m) => (m.id === sel.id ? { ...m, ...p } : m)));
  const add = (shape: ShapeId) => { const m = makeMask(shape); onChange([...masks, m], m.id); setMore(false); };
  return (
    <>
      <div className="chip-grid tiny">
        {MASK_SHAPES.map((s) => <button key={s} className="chip" onClick={() => add(s)}><ShapeIcon id={s} size={20} />{SHAPES.find((x) => x.id === s)!.label}</button>)}
        <button className={`chip ${drafting ? "on" : ""}`} onClick={() => onDraw(!drafting)}>✎ {drafting ? "Stop drawing" : "Draw my own"}</button>
        <button className="chip" onClick={() => setMore(!more)}>{more ? "Fewer shapes" : "More shapes…"}</button>
      </div>
      {more && <ShapeGrid onPick={add} />}
      {drafting && <p className="warn">Tap round the part you want to mask, on the stage. Tap the first dot to finish.</p>}

      {masks.length > 0 && <div className="mask-list">
        {masks.map((m, i) => (
          <div key={m.id} className={`mask-row ${m.id === selMask ? "on" : ""}`} onClick={() => onSelect(m.id === selMask ? undefined : m.id)}>
            <ShapeIcon id={m.shape === "free" ? "cloud" : m.shape} size={20} />
            <span>Mask {i + 1} · {m.mode === "hide" ? "hides" : "keeps only"}</span>
            <button className={`switch mini ${m.on ? "on" : ""}`} role="switch" aria-checked={m.on} aria-label="Mask on" onClick={(e) => { e.stopPropagation(); onChange(masks.map((k) => (k.id === m.id ? { ...k, on: !k.on } : k))); }}><span /></button>
          </div>
        ))}
      </div>}

      {sel && <div className="mask-edit">
        <Row label="Mode" tip="Hide: blanks out the inside of the mask (e.g. a light switch or a face). Keep only: everything outside the mask disappears, like cutting the picture into that shape.">
          <Seg value={sel.mode} onChange={(v) => patch({ mode: v })} options={[{ id: "hide", label: "Hide inside" }, { id: "keep", label: "Keep only inside" }]} />
        </Row>
        <Slider label="Soft edge" tip="Blurs the mask's edge so it fades instead of a hard cut." value={sel.feather} min={0} max={0.15} step={0.005} onChange={(v) => patch({ feather: v })} format={(v) => (v ? `${Math.round(v * 100 / 0.15)}%` : "Hard")} />
        <Slider label="Size" tip="Grows or shrinks the mask from its middle." value={Math.max(sel.w, sel.h)} min={0.03} max={1.5}
          onChange={(v) => { const k = v / Math.max(sel.w, sel.h, 0.001); onChange(masks.map((m) => (m.id === sel.id ? resizeMask(m, m.w * k, m.h * k) : m))); }} format={(v) => `${Math.round(v * 100)}%`} />
        {sel.shape !== "free" && <Slider label="Rotate" value={sel.rot} min={-180} max={180} step={1} unit="°" onChange={(v) => patch({ rot: v })} />}
        {advanced && <>
          <Slider label="Width" value={sel.w} min={0.02} max={1.5} onChange={(v) => onChange(masks.map((m) => (m.id === sel.id ? resizeMask(m, v, m.h) : m)))} format={(v) => `${Math.round(v * 100)}%`} />
          <Slider label="Height" value={sel.h} min={0.02} max={1.5} onChange={(v) => onChange(masks.map((m) => (m.id === sel.id ? resizeMask(m, m.w, v) : m)))} format={(v) => `${Math.round(v * 100)}%`} />
          <Toggle label="Mask on" tip="Turn it off to compare with and without." value={sel.on} onChange={(v) => patch({ on: v })} />
        </>}
        <div className="btns">
          <Btn onClick={() => { const d = { ...structuredClone(sel), id: makeMask("rect").id, x: sel.x + 0.05, y: sel.y + 0.05, points: sel.points?.map((p) => ({ x: p.x + 0.05, y: p.y + 0.05 })) }; onChange([...masks, d], d.id); }}>Duplicate</Btn>
          <Btn onClick={() => onSelect(undefined)}>Done</Btn>
          <Btn kind="danger" onClick={() => onChange(masks.filter((m) => m.id !== sel.id), null)}>Delete</Btn>
        </div>
      </div>}
      {!masks.length && !drafting && <p className="note">A mask hides part of this shape, like a light switch or a gap on the wall. Pick a mask shape, then drag it into place on the stage.</p>}
    </>
  );
}
