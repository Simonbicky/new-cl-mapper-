import { useState, useSyncExternalStore, type ReactNode } from "react";

// Tips: a small ⓘ beside a setting explains it. Can be hidden from the Shows tab once you know the app.
const tipSubs = new Set<() => void>();
export const tipsOn = () => localStorage.getItem("tfdemo-tips") !== "0";
export const setTipsOn = (on: boolean) => { localStorage.setItem("tfdemo-tips", on ? "1" : "0"); tipSubs.forEach((f) => f()); };
const useTips = () => useSyncExternalStore((f) => { tipSubs.add(f); return () => { tipSubs.delete(f); }; }, tipsOn);

export function Tip({ text }: { text?: string }) {
  const on = useTips();
  const [open, setOpen] = useState(false);
  if (!text || !on) return null;
  return (
    <>
      <button type="button" className={`tip-btn ${open ? "on" : ""}`} aria-label="What does this do?" aria-expanded={open}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(!open); }}>i</button>
      {open && <span className="tip-text" role="note">{text}</span>}
    </>
  );
}

export const Row = ({ label, children, hint, tip }: { label: string; children: ReactNode; hint?: string; tip?: string }) => (
  <div className="row-wrap">
    <div className="row"><span className="row-label">{label}{hint && <em>{hint}</em>}</span><span className="row-ctl">{children}</span></div>
    <Tip text={tip} />
  </div>
);

export function Slider({ label, value, min, max, step = 0.01, unit = "", onChange, format, tip }: {
  label: string; value: number; min: number; max: number; step?: number; unit?: string;
  onChange: (v: number) => void; format?: (v: number) => string; tip?: string;
}) {
  return (
    <Row label={label} tip={tip}>
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
      <output>{format ? format(value) : `${+value.toFixed(2)}${unit}`}</output>
    </Row>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button key={o.id} role="radio" aria-checked={o.id === value} className={o.id === value ? "on" : ""} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}

export const Toggle = ({ label, value, onChange, tip }: { label: string; value: boolean; onChange: (v: boolean) => void; tip?: string }) => (
  <Row label={label} tip={tip}>
    <button role="switch" aria-label={label} aria-checked={value} className={`switch ${value ? "on" : ""}`} onClick={() => onChange(!value)}><span /></button>
  </Row>
);

export const Btn = ({ children, onClick, kind, disabled }: { children: ReactNode; onClick: () => void; kind?: "primary" | "danger"; disabled?: boolean }) => (
  <button className={`btn ${kind ?? ""}`} onClick={onClick} disabled={disabled}>{children}</button>
);

export const Group = ({ title, children, tip }: { title?: string; children: ReactNode; tip?: string }) => (
  <div className="group">{title && <h3>{title}<Tip text={tip} /></h3>}{children}</div>
);

export function NumberIn({ label, value, step = 1, unit, onChange, tip }: { label: string; value: number; step?: number; unit?: string; onChange: (v: number) => void; tip?: string }) {
  return (
    <Row label={label} tip={tip}>
      <input className="num" type="number" aria-label={label} inputMode="decimal" step={step} value={+value.toFixed(3)}
        onChange={(e) => Number.isFinite(+e.target.value) && onChange(+e.target.value)} />
      {unit && <span className="unit">{unit}</span>}
    </Row>
  );
}
