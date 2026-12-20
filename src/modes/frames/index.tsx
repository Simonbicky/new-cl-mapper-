import type { ModeDef } from "../types";
export const mode: ModeDef = {
  id: "frames", name: "Frames",
  Stage: () => <div className="stage" />,
  Panel: () => <p className="note">Coming next.</p>,
};
