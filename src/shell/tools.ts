import type { Session } from "../store/session";
import { surfaceContent } from "../modes/frames/layouts";

/** Which panel is open. "modes" is the list of tabs; "panel" is a whole tab's settings. */
export type ToolId = "modes" | "progress" | "band" | "sensory" | "panel" | "add" | "backdrop" | "more" | "media" | "warp" | "mask" | "look";
export type BarItem = ToolId | "projector" | "undo" | "redo" | "perform" | "cancel" | "nudge-left" | "nudge-up" | "nudge-down" | "nudge-right" | "corner-done";
export type Bar = "idle" | "shape" | "corner" | "draw" | "pick" | "other";

export const LABEL: Record<BarItem, string> = {
  modes: "Go to", progress: "Extras", band: "Band", sensory: "Sensory", projector: "Projector", panel: "Controls", add: "Add", backdrop: "Backdrop", more: "More", media: "Media", warp: "Warp", mask: "Mask", look: "Look",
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
  idle: ["add", "backdrop", "undo", "redo", "more"],
  shape: ["media", "warp", "mask", "look", "more", "undo", "redo"],
  corner: ["nudge-left", "nudge-up", "nudge-down", "nudge-right", "undo", "corner-done"],
  draw: ["cancel"],
  pick: [],
  other: ["panel", "undo", "redo"],
};

/** Parts of the app that aren't a page of settings for one mode. "live" is the cues. */
export type Tab = Session["mode"] | "show" | "live" | "out";
/** A whole page (the menu, Band, Shows...), not a tool for what's on the stage, so the stage's toolbar makes way for it. */
export const isPage = (tool: ToolId | null, tab: Tab) => tool === "modes" || tool === "progress" || tool === "band" || tool === "sensory" || (tool === "panel" && (tab === "show" || tab === "live" || tab === "out"));

/** Advanced is only offered where it shows something more. */
export function hasAdvanced(tool: ToolId | null, tab: Tab, session: Session): boolean {
  if (tool === "panel") return !isPage(tool, tab);
  const f = session.frames, sel = f.surfaces.find((s) => s.id === f.sel);
  if (tool === "more") return true;
  if (!sel) return false;
  if (tool === "media") return (sel.cells ? sel.cells.find((c) => c.id === f.selCell)?.content : surfaceContent(sel))?.kind === "effects";
  return tool === "warp" || tool === "look" || (tool === "mask" && !!sel.masks?.some((m) => m.id === f.selMask));
}

/** Shape tools close when the shape is let go, and stage tools close when one is picked. */
export function toolStillFits(tool: ToolId, bar: Bar): boolean {
  if (tool === "modes" || tool === "progress" || tool === "band" || tool === "sensory" || tool === "panel") return true;
  if (tool === "more") return bar === "idle" || bar === "shape" || bar === "corner";
  if (tool === "add" || tool === "backdrop") return bar === "idle";
  return bar === "shape" || bar === "corner";
}
