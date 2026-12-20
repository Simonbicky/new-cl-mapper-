import type { ModeDef } from "../types";
export const mode: ModeDef = {
  id: "fx", name: "FX",
  Stage: () => <div className="stage" />,
  Panel: () => <p className="note">Coming next.</p>,
};
