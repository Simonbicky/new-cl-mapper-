import { Btn, Group } from "../../shell/ui";
import type { FramesState } from "../../store/session";
import { align, alignTargets, type AlignOp } from "./align";

const I = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d={d} /></svg>;
const TOOLS: { title: string; ops: { op: AlignOp; label: string; d: string }[] }[] = [
  { title: "Align", ops: [
    { op: "left", label: "Left", d: "M4 3v18M7 6h12v4H7zM7 14h7v4H7z" }, { op: "centre", label: "Centre", d: "M12 3v18M6 6h12v4H6zM8.500 14h7v4h-7z" }, { op: "right", label: "Right", d: "M20 3v18M5 6h12v4H5zM10 14h7v4h-7z" },
    { op: "top", label: "Top", d: "M3 4h18M6 7h4v12H6zM14 7h4v7h-4z" }, { op: "middle", label: "Middle", d: "M3 12h18M6 6h4v12H6zM14 8.500h4v7h-4z" }, { op: "bottom", label: "Bottom", d: "M3 20h18M6 5h4v12H6zM14 10h4v7h-4z" },
  ] },
  { title: "Space evenly", ops: [
    { op: "spread-x", label: "Across", d: "M3 5v14M21 5v14M10 7h4v10h-4z" }, { op: "spread-y", label: "Down", d: "M5 3h14M5 21h14M7 10h10v4H7z" },
  ] },
  { title: "Make the same", ops: [
    { op: "same-w", label: "Width", d: "M4 5h16v5H4zM4 15h16M4 13v4M20 13v4" }, { op: "same-h", label: "Height", d: "M5 4h5v16H5zM16 4v16M14 4h4M14 20h4" }, { op: "same-size", label: "Size", d: "M3 7h8v10H3zM13 7h8v10h-8z" },
  ] },
];

/** Align, space and match several shapes at once. */
export function LineUpGroup({ f, set, closeSheet }: { f: FramesState; set: (p: Partial<FramesState>) => void; closeSheet?: () => void }) {
  const on = alignTargets(f.surfaces, f.pick), all = on.length === f.surfaces.length;
  const ref = on.find((s) => s.id === f.sel) ?? on[0];
  const toggle = (id: string) => { const cur = all && !(f.pick && f.pick.length >= 2) ? f.surfaces.map((s) => s.id) : f.pick!; set({ pick: cur.includes(id) ? cur.filter((k) => k !== id) : [...cur, id] }); };
  return (
    <Group title="Line up shapes" tip="Lines several shapes up with each other. It works on every shape unless you pick some. Locked shapes stay put, and the others line up with them.">
      <div className="pick-row">
        {f.surfaces.map((s) => <button key={s.id} className={`pick ${on.includes(s) ? "on" : ""}`} aria-pressed={on.includes(s)} onClick={() => toggle(s.id)}>{s.name}{s.locked ? " (locked)" : ""}</button>)}
      </div>
      <div className="btns">
        <Btn onClick={() => { set({ picking: true, pick: [], sel: undefined, selCell: undefined, selMask: undefined }); closeSheet?.(); }}>Pick on the stage</Btn>
        {!all && <Btn onClick={() => set({ pick: undefined })}>Use all</Btn>}
      </div>
      {TOOLS.map((g) => (
        <div key={g.title}>
          <div className="grid-label">{g.title}{g.title === "Make the same" && ref ? ` as ${ref.name}` : ""}</div>
          <div className="chip-grid tools">
            {g.ops.map((o) => <button key={o.op} className="chip" disabled={o.op.startsWith("spread") && on.length < 3} onClick={() => set({ surfaces: align(f.surfaces, f.pick, o.op, f.sel) })}><I d={o.d} />{o.label}</button>)}
          </div>
        </div>
      ))}
      {on.length < 3 && <p className="note">Space evenly needs three or more shapes.</p>}
    </Group>
  );
}
