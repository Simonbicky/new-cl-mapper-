import type { ReactNode } from "react";

export const Row = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="row"><span className="row-label">{label}{hint && <em>{hint}</em>}</span><span className="row-ctl">{children}</span></label>
);

export function Slider({ label, value, min, max, step = 0.01, unit = "", onChange, format }: {
  label: string; value: number; min: number; max: number; step?: number; unit?: string;
  onChange: (v: number) => void; format?: (v: number) => string;
}) {
  return (
    <Row label={label}>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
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

export const Toggle = ({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) => (
  <Row label={label}>
    <button role="switch" aria-checked={value} className={`switch ${value ? "on" : ""}`} onClick={() => onChange(!value)}><span /></button>
  </Row>
);

export const Btn = ({ children, onClick, kind, disabled }: { children: ReactNode; onClick: () => void; kind?: "primary" | "danger"; disabled?: boolean }) => (
  <button className={`btn ${kind ?? ""}`} onClick={onClick} disabled={disabled}>{children}</button>
);

export const Group = ({ title, children }: { title?: string; children: ReactNode }) => (
  <div className="group">{title && <h3>{title}</h3>}{children}</div>
);

export function NumberIn({ label, value, step = 1, unit, onChange }: { label: string; value: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <Row label={label}>
      <input className="num" type="number" inputMode="decimal" step={step} value={+value.toFixed(3)}
        onChange={(e) => Number.isFinite(+e.target.value) && onChange(+e.target.value)} />
      {unit && <span className="unit">{unit}</span>}
    </Row>
  );
}
