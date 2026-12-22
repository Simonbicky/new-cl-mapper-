import type { SceneState, Session } from "../../store/session";
import { PRESETS } from "../scene/presets";

export type SavedScene = { name: string; scene: SceneState };
export const BG_SCENES = [
  { id: "mine", label: "My scene (Scene tab)" },
  { id: "liveBand", label: "Live band stage" },
  { id: "ardee", label: "Ardee platform" },
  { id: "threeFrames", label: "Three Frames room" },
] as const;

export const loadSavedScenes = (): SavedScene[] => { try { return JSON.parse(localStorage.getItem("tf-scene-presets") || "[]"); } catch { return []; } };

/** The 3D scene to draw behind the Map: the Scene tab's own build, a preset, or a saved scene ("saved:<name>"). */
export function resolveBgScene(id: string, s: Session, saved: SavedScene[]): SceneState {
  if (id === "mine") return s.scene;
  if (id.startsWith("saved:")) return saved.find((x) => x.name === id.slice(6))?.scene ?? s.scene;
  const p = PRESETS[id as keyof typeof PRESETS];
  return p ? p.scene() : s.scene;
}
