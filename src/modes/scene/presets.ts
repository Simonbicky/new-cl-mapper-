import { uid, type AssetKind, type SceneItem, type SceneState } from "../../store/session";

const it = (kind: AssetKind, x: number, z: number, rot = 0, y = 0, scale = 1): SceneItem => ({ id: uid(), kind, x, y, z, rot, scale });

export const PRESETS: Record<"threeFrames" | "ardee" | "liveBand", { label: string; scene: () => SceneState }> = {
  threeFrames: {
    label: "Three Frames",
    scene: () => ({ preset: "threeFrames", items: [it("frame", -0.5, 0), it("frame", 0, 0), it("frame", 0.5, 0), it("projector", 0, 1.6, Math.PI, 0.8), it("person", 0, 3.2, Math.PI)] }),
  },
  ardee: {
    label: "Ardee platform",
    scene: () => ({
      preset: "ardee",
      items: [it("stage", 0, -0.6, 0, 0, 1), it("screen", 0, -2.1, 0, 0.4, 1.6), it("pane", 0, 0.6, 0, 0.4, 2), it("person", -1, -1.4, 0.4, 0.4), it("person", 1.1, -1.2, -0.3, 0.4), it("projector", 0, 1.6, Math.PI, 0.4), it("person", 0, 4, Math.PI)],
    }),
  },
  liveBand: {
    label: "Live band",
    scene: () => ({
      preset: "liveBand",
      items: [
        it("stage", 0, -0.5), it("truss", 0, -1.9, 0, 0.4), it("screen", 0, -2.1, 0, 0.4, 1.4),
        it("drums", 0, -1.2, 0, 0.4), it("amp", -1.6, -1.3, 0.2, 0.4), it("amp", 1.6, -1.3, -0.2, 0.4),
        it("mic", -0.9, 0.3, 0, 0.4), it("mic", 0.9, 0.3, 0, 0.4), it("keyboard", 2.1, -0.2, -0.4, 0.4),
        it("speaker", -3.4, 0.9, 0.3), it("speaker", 3.4, 0.9, -0.3),
      ],
    }),
  },
};
