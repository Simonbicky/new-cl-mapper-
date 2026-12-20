import type { ModeDef } from "../types";
export const mode: ModeDef = {
  id: "scene", name: "Scene",
  Stage: () => <div className="stage" />,
  Panel: () => <p className="note">Coming next.</p>,
};
