import type { Session } from "../store/session";

/** Which panel is open. "modes" is the list of tabs; "panel" is a whole tab's settings. */
export type ToolId = "modes" | "progress" | "band" | "sensory" | "projector" | "panel" | "add" | "backdrop" | "more" | "media" | "warp" | "mask" | "look";
export type BarItem = ToolId | "undo" | "redo" | "perform" | "cancel" | "nudge-left" | "nudge-up" | "nudge-down" | "nudge-right" | "corner-done";
export type Bar = "idle" | "shape" | "corner" | "draw" | "pick" | "other";

export const LABEL: Record<BarItem, string> = {
  modes: "Go to", progress: "In progress", band: "Band", sensory: "Sensory", projector: "Projector", panel: "Controls", add: "Add", backdrop: "Backdrop", more: "More", media: "Media", warp: "Warp", mask: "Mask", look: "Look",
  undo: "Undo", redo: "Redo", perform: "Perform", cancel: "Stop drawing",
  "nudge-left": "Left", "nudge-up": "Up", "nudge-down": "Down", "nudge-right": "Right", "corner-done": "Done",
};

/** What the person is doing on the stage right now, which decides the toolbar. */
export function barFor(session: Session): Bar {
  if (session.mode !== "frames") return "other";
  const f = session.frames, sel = f.surfaces.find((s) => s.id === f.sel);
  if (f.picking || session.band?.placing) return "pick"; // the stage has its own Done button
  if (f.shapeDraft || (sel && f.maskDraft)) return "draw";
  if (!sel) return "idle";
  return f.selCorner !== undefined && !sel.mesh && !f.selMask && !f.blackout ? "corner" : "shape";
}

export const BAR: Record<Bar, BarItem[]> = {
  idle: ["add", "backdrop", "undo", "redo", "more", "perform"],
  shape: ["media", "warp", "mask", "look", "more", "undo"],
  corner: ["nudge-left", "nudge-up", "nudge-down", "nudge-right", "undo", "corner-done"],
  draw: ["cancel"],
  pick: [],
  other: ["panel", "undo", "redo", "perform"],
};

/** Shape tools close when the shape is let go, and stage tools close when one is picked. */
export function toolStillFits(tool: ToolId, bar: Bar): boolean {
  if (tool === "modes" || tool === "progress" || tool === "band" || tool === "sensory" || tool === "projector" || tool === "panel") return true;
  if (tool === "more") return bar === "idle" || bar === "shape" || bar === "corner";
  if (tool === "add" || tool === "backdrop") return bar === "idle";
  return bar === "shape" || bar === "corner";
}
