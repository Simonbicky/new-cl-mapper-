import { useState } from "react";
import { Btn, NumberIn, Row, Seg } from "../../shell/ui";
import type { Surface } from "../../store/session";
import { FRAME_SIZES, fromCm, realFrames, resizeReal, scaleSurface, toCm, type Arrange, type Unit } from "./sizing";

const loadUnit = (): Unit => (localStorage.getItem("tf-unit") === "cm" ? "cm" : "in");
const near = (a: number, b: number) => Math.abs(a - b) < 0.02;

function useSize(w0 = 10.16, h0 = 15.24) {
  const [unit, setU] = useState<Unit>(loadUnit);
  const [size, setSize] = useState({ w: w0, h: h0 }); // cm
  return { unit, size, setSize, setUnit: (u: Unit) => { localStorage.setItem("tf-unit", u); setU(u); } };
}

/** Pick a common frame size or type your own, portrait or landscape. */
function SizePicker({ unit, setUnit, size, setSize }: ReturnType<typeof useSize>) {
  const wide = size.w > size.h, turn = (w: number, h: number) => (wide ? { w: Math.max(w, h), h: Math.min(w, h) } : { w: Math.min(w, h), h: Math.max(w, h) });
  const set = (k: "w" | "h", v: number) => { if (v > 0) setSize({ ...size, [k]: toCm(v, unit) }); };
  return (
    <>
      <div className="chip-grid tiny">
        {FRAME_SIZES.map((f) => <button key={f.id} className={`chip ${near(Math.max(size.w, size.h), f.w) && near(Math.min(size.w, size.h), f.h) ? "on" : ""}`} onClick={() => setSize(turn(f.w, f.h))}>{f.label}</button>)}
      </div>
      <Row label="Way round"><Seg value={wide ? "l" : "p"} onChange={(v) => { if ((v === "l") !== wide) setSize({ w: size.h, h: size.w }); }} options={[{ id: "p", label: "Portrait" }, { id: "l", label: "Landscape" }]} /></Row>
      <Row label="Units"><Seg value={unit} onChange={setUnit} options={[{ id: "in", label: "Inches" }, { id: "cm", label: "cm" }]} /></Row>
      <NumberIn label="Width" value={fromCm(size.w, unit)} step={0.25} unit={unit} onChange={(v) => set("w", v)} />
      <NumberIn label="Height" value={fromCm(size.h, unit)} step={0.25} unit={unit} onChange={(v) => set("h", v)} />
    </>
  );
}

const words = (w: number, h: number, u: Unit) => `${fromCm(w, u)} × ${fromCm(h, u)} ${u}`;

/** Add one frame, a row or a stack, at the frame's true proportions. */
export function RealSizeGroup({ surfaces, onAdd }: { surfaces: Surface[]; onAdd: (s: Surface[]) => void }) {
  const z = useSize();
  const [arrange, setArrange] = useState<Arrange>("single");
  const [count, setCount] = useState<"2" | "3">("3");
  const [gap, setGap] = useState(z.unit === "in" ? 5.08 : 5); // 2 in or 5 cm
  return (
    <details className="more">
      <summary>📐 Real frame size: {words(z.size.w, z.size.h, z.unit)}</summary>
      <SizePicker {...z} />
      <div className="one-line"><Row label="Layout" tip="Single: one frame. Across: side by side. Stacked: one above the other. Each is its own shape, so you can warp them one by one."><Seg value={arrange} onChange={setArrange} options={[{ id: "single", label: "Single" }, { id: "across", label: "Across" }, { id: "stacked", label: "Stacked" }]} /></Row></div>
      {arrange !== "single" && <>
        <Row label="How many"><Seg value={count} onChange={setCount} options={[{ id: "2", label: "2" }, { id: "3", label: "3" }]} /></Row>
        <NumberIn label="Gap" tip="The real space between the frames, measured edge to edge." value={fromCm(gap, z.unit)} step={0.5} unit={z.unit} onChange={(v) => { if (v >= 0) setGap(toCm(v, z.unit)); }} />
      </>}
      <div className="btns"><Btn kind="primary" onClick={() => onAdd(realFrames({ ...z.size, arrange, count: +count, gap }, window.innerWidth, window.innerHeight, surfaces))}>＋ Add {arrange === "single" ? "this frame" : `${count} ${arrange}`}</Btn></div>
      <p className="note">Made at the right proportions first. Then drag it into place and pull the corners to fit.</p>
    </details>
  );
}

/** Give the chosen shape (and its windows) a real frame's proportions. */
export function FitToSize({ s, onChange }: { s: Surface; onChange: (s: Surface) => void }) {
  const z = useSize(s.real?.w, s.real?.h);
  return (
    <details className="more" key={s.id}>
      <summary>📐 Real size{s.real ? `: ${words(s.real.w, s.real.h, z.unit)}` : ""}</summary>
      <SizePicker {...z} />
      <div className="btns">
        <Btn kind="primary" disabled={s.locked} onClick={() => onChange(resizeReal(s, z.size.w, z.size.h, window.innerWidth, window.innerHeight))}>Set to {words(z.size.w, z.size.h, z.unit)}</Btn>
        <Btn disabled={s.locked} onClick={() => onChange(scaleSurface(s, 1 / 1.05))}>Smaller</Btn>
        <Btn disabled={s.locked} onClick={() => onChange(scaleSurface(s, 1.05))}>Bigger</Btn>
      </div>
      <p className="note">Set squares the shape up at that size, so do it before you warp the corners. Smaller and Bigger keep the shape as it is.</p>
    </details>
  );
}
