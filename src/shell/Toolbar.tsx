import { useEffect, useRef } from "react";
import { BAR, LABEL, type Bar, type BarItem, type ToolId } from "./tools";

const ICON: Record<BarItem, string> = {
  modes: "M4 7h16M4 12h16M4 17h16", panel: "M4 7h9M19 7h1M4 17h1M11 17h9M13 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0M5 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  progress: "M6 3h12M6 21h12M7 3c0 5 10 7 10 9s-10 4-10 9M17 3c0 5-10 7-10 9s10 4 10 9",
  band: "M5 9a7 3 0 1 0 14 0a7 3 0 1 0 -14 0M5 9v7a7 3 0 0 0 14 0V9",
  sensory: "M12 20a8 8 0 1 0 0-16a8 8 0 0 0 0 16M12 15a3 3 0 1 0 0-6a3 3 0 0 0 0 6",
  projector: "M3 5h18v11H3zM8 20h8M12 16v4",
  add: "M12 5v14M5 12h14", backdrop: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01", more: "M5 12h.01M12 12h.01M19 12h.01",
  media: "M4 5h16v14H4zM10 9l5 3-5 3z", warp: "M5 6l14-2-2 15-11-2zM12 5l-.5 13M5.500 12l12.500-.500", mask: "M4 4h16v16H4zM8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0",
  look: "M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 4v16M12 9h7M12 14h7.500",
  undo: "M9 6L5 10l4 4M5 10h9a5 5 0 0 1 0 10h-3", redo: "M15 6l4 4-4 4M19 10h-9a5 5 0 0 0 0 10h3", perform: "M7 5l12 7-12 7z", cancel: "M6 6l12 12M18 6L6 18",
  "nudge-left": "M19 12H5M11 6l-6 6 6 6", "nudge-right": "M5 12h14M13 6l6 6-6 6", "nudge-up": "M12 19V5M6 11l6-6 6 6", "nudge-down": "M12 5v14M6 13l6 6 6-6", "corner-done": "M5 13l4 4L19 7",
};
export const Icon = ({ id }: { id: BarItem }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={id === "more" ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={ICON[id]} /></svg>
);

const NUDGE: Partial<Record<BarItem, [number, number]>> = { "nudge-left": [-1, 0], "nudge-right": [1, 0], "nudge-up": [0, -1], "nudge-down": [0, 1] };

/** One nudge per tap; keep holding to keep moving. */
function NudgeButton({ id, onNudge }: { id: BarItem; onNudge: (dx: number, dy: number) => void }) {
  const latest = useRef(onNudge); latest.current = onNudge;
  const timer = useRef(0);
  const go = () => latest.current(...NUDGE[id]!);
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  const start = (e: React.PointerEvent) => {
    if (e.button) return;
    go(); stop();
    const again = () => { go(); timer.current = window.setTimeout(again, 60); };
    timer.current = window.setTimeout(again, 400);
  };
  return (
    <button aria-label={`Nudge ${LABEL[id].toLowerCase()}`} onPointerDown={start} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop}
      onContextMenu={(e) => e.preventDefault()} onClick={(e) => { if (e.detail === 0) go(); /* keyboard */ }}><Icon id={id} />{LABEL[id]}</button>
  );
}

export function Toolbar({ bar, tool, busy, empty, canUndo, canRedo, onItem, onNudge, hide = [] }: {
  hide?: BarItem[];
  bar: Bar; tool: ToolId | null; busy: boolean; empty: boolean; canUndo: boolean; canRedo: boolean;
  onItem: (i: BarItem) => void; onNudge: (dx: number, dy: number) => void;
}) {
  const items = BAR[bar].filter((i) => !hide.includes(i));
  if (!items.length) return null;
  return (
    <div className={`toolbar ${busy ? "busy" : ""} ${tool ? "open" : ""}`} role="toolbar" aria-label={bar === "corner" ? "Move this corner" : bar === "shape" ? "Shape tools" : "Tools"}>
      {items.map((i) => NUDGE[i] ? <NudgeButton key={i} id={i} onNudge={onNudge} /> : (
        <button key={i} className={`${tool === i ? "on" : ""} ${i === "perform" || i === "corner-done" || (i === "add" && empty) ? "main" : ""}`}
          aria-pressed={tool && i !== "undo" && i !== "redo" && i !== "perform" ? tool === i : undefined}
          disabled={(i === "undo" && !canUndo) || (i === "redo" && !canRedo)} onClick={() => onItem(i)}><Icon id={i} />{LABEL[i]}</button>
      ))}
    </div>
  );
}
