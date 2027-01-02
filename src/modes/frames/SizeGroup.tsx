import { Pic } from "../../shell/Pic";
import { useState } from "react";
import { Btn, Group, NumberIn, Row, Seg } from "../../shell/ui";
import type { Surface } from "../../store/session";
import { FRAME_SIZES, fromCm, realFrames, resizeReal, toCm, type Arrange, type Unit } from "./sizing";
import { pictureSize } from "../../live/projector";
import { currentWall, loadWall, saveWall, wallFromLines, type Wall } from "./wall";

const loadUnit = (): Unit => (localStorage.getItem("tf-unit") === "cm" ? "cm" : "in");
const near = (a: number, b: number) => Math.abs(a - b) < 0.02;

let lastSize = { w: 10.16, h: 15.24 }; // kept while you go off to measure

function useSize(w0 = lastSize.w, h0 = lastSize.h) {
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
export function RealSizeGroup({ surfaces, onAdd, onMeasure, toast }: { surfaces: Surface[]; onAdd: (s: Surface[]) => void; onMeasure: () => void; toast: (m: string) => void }) {
  const z = useSize();
  const wall = currentWall();
  lastSize = z.size;
  const [arrange, setArrange] = useState<Arrange>("single");
  const [count, setCount] = useState<"2" | "3">("3");
  const [gap, setGap] = useState(z.unit === "in" ? 5.08 : 5); // 2 in or 5 cm
  return (
    <details className="more">
      <summary><Pic id="ruler" /> Real frame size: {words(z.size.w, z.size.h, z.unit)}</summary>
      <SizePicker {...z} />
      <div className="one-line"><Row label="Layout" tip="Single: one frame. Across: side by side. Stacked: one above the other. Each is its own shape, so you can warp them one by one."><Seg value={arrange} onChange={setArrange} options={[{ id: "single", label: "Single" }, { id: "across", label: "Across" }, { id: "stacked", label: "Stacked" }]} /></Row></div>
      {arrange !== "single" && <>
        <Row label="How many"><Seg value={count} onChange={setCount} options={[{ id: "2", label: "2" }, { id: "3", label: "3" }]} /></Row>
        <NumberIn label="Gap" tip="The real space between the frames, measured edge to edge." value={fromCm(gap, z.unit)} step={0.5} unit={z.unit} onChange={(v) => { if (v >= 0) setGap(toCm(v, z.unit)); }} />
      </>}
      {!wall && <p className="warn">{loadWall() ? "The screen has been turned or resized since you measured, so measure again." : "The app doesn't know how big your projection is yet. Measure it once and frames come out at their real size."}</p>}
      <div className="btns">
        {!wall && <Btn kind="primary" onClick={onMeasure}>Measure my projection</Btn>}
        <Btn kind={wall ? "primary" : undefined} onClick={() => {
          const list = realFrames({ ...z.size, arrange, count: +count, gap }, pictureSize().W, pictureSize().H, surfaces, wall);
          if (list.some((s) => s.corners[0].x < 0 || s.corners[0].y < 0 || s.corners[2].x > 1 || s.corners[2].y > 1)) toast("That's bigger than your projected picture. Move the projector back, then measure again.");
          onAdd(list);
        }}>＋ Add {arrange === "single" ? "this frame" : `${count} ${arrange}`}{wall ? "" : " without measuring"}</Btn>
      </div>
      {wall ? <>
        <p className="note">Real size: your whole picture is {words(wall.across, wall.down, z.unit)} on the wall. Moved the projector or changed its zoom? Measure again.</p>
        <div className="btns"><Btn onClick={onMeasure}>Measure again</Btn></div>
      </> : <p className="note">Without measuring, the shape is right but the size isn't: drag the corners to fit.</p>}
    </details>
  );
}

/** Give the chosen shape (and its windows) a real frame's proportions. */
export function FitToSize({ s, onChange }: { s: Surface; onChange: (s: Surface) => void }) {
  const z = useSize(s.real?.w, s.real?.h);
  return (
    <details className="more" key={s.id}>
      <summary><Pic id="ruler" /> Real size{s.real ? `: ${words(s.real.w, s.real.h, z.unit)}` : ""}</summary>
      <SizePicker {...z} />
      <div className="btns">
        <Btn kind="primary" disabled={s.locked} onClick={() => onChange(resizeReal(s, z.size.w, z.size.h, pictureSize().W, pictureSize().H, currentWall()))}>Set to {words(z.size.w, z.size.h, z.unit)}</Btn>
      </div>
      <p className="note">Set squares the shape up at that size, so do it before you warp the corners.</p>
    </details>
  );
}

/** Type in the two lines measured on the wall. */
export function MeasureGroup({ surfaces, onSave, onCancel }: { surfaces: Surface[]; onSave: (w: Wall, resize: boolean) => void; onCancel: () => void }) {
  const [unit, setUnit] = useState<Unit>(loadUnit);
  const [a, setA] = useState(""), [b, setB] = useState("");
  const A = toCm(parseFloat(a.replace(",", ".")), unit), B = toCm(parseFloat(b.replace(",", ".")), unit), ok = A > 0 && B > 0;
  const wall = ok ? wallFromLines(A, B, pictureSize().W, pictureSize().H) : null;
  const odd = wall && Math.abs(wall.across / wall.down / wall.aspect - 1) > 0.15;
  const n = surfaces.filter((s) => s.real && !s.locked).length;
  const save = (resize: boolean) => { if (wall) { saveWall(wall); onSave(wall, resize); } };
  const line = (label: string, v: string, set: (v: string) => void) => (
    <Row label={label}><input className="num" type="text" inputMode="decimal" aria-label={label} value={v} onChange={(e) => set(e.target.value)} /><span className="unit">{unit}</span></Row>
  );
  return (
    <Group title="Measure my projection">
      <p className="note">Measure both lines on the wall with a tape, from end mark to end mark.</p>
      <Row label="Units"><Seg value={unit} onChange={(u: Unit) => { localStorage.setItem("tf-unit", u); setUnit(u); }} options={[{ id: "in", label: "Inches" }, { id: "cm", label: "cm" }]} /></Row>
      {line("Line A", a, setA)}
      {line("Line B", b, setB)}
      {odd && <p className="warn">Those two don't match the shape of this screen. Check the numbers and units. It's fine if the projector shows a separate output window.</p>}
      <div className="btns">
        {n > 0 && <Btn kind="primary" disabled={!ok} onClick={() => save(true)}>Save and resize {n === 1 ? "my frame" : `my ${n} frames`}</Btn>}
        <Btn kind={n ? undefined : "primary"} disabled={!ok} onClick={() => save(false)}>{n ? "Save only" : "Save"}</Btn>
        <Btn onClick={onCancel}>Cancel</Btn>
      </div>
    </Group>
  );
}

/** Smaller / Bigger for a whole shape, or for everything at once. */
export function ResizeRow({ label, tip, disabled, onScale }: { label: string; tip: string; disabled?: boolean; onScale: (k: number) => void }) {
  return <Row label={label} tip={tip}><div className="btns"><Btn disabled={disabled} onClick={() => onScale(1 / 1.05)}>− Smaller</Btn><Btn disabled={disabled} onClick={() => onScale(1.05)}>＋ Bigger</Btn></div></Row>;
}
