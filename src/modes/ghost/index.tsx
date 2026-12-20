import type { ModeDef } from "../types";
export const mode: ModeDef = {
  id: "ghost", name: "Ghost",
  Stage: () => <div className="stage" />,
  Panel: () => <p className="note">Coming next.</p>,
};
