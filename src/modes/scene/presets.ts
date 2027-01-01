import { uid, type AssetKind, type SceneItem, type SceneState } from "../../store/session";

const it = (kind: AssetKind, x: number, z: number, rot = 0, y = 0, scale = 1): SceneItem => ({ id: uid(), kind, x, y, z, rot, scale });

export const PRESETS: Record<"threeFrames" | "ardee" | "liveBand", { label: string; scene: () => SceneState }> = {
  threeFrames: {
    label: "Three Frames",
    scene: () => ({ preset: "threeFrames", place: "white", lights: "dark", items: [it("frame", -0.5, 0), it("frame", 0, 0), it("frame", 0.5, 0), it("plinth", 0, 1.25), { ...it("projector", 0.11, 1.25, Math.PI, 1), tilt: 10 }, it("person", -1.2, 2.4, 2.7), it("person", 1.3, 2.7, -2.8)] }),
  },
  ardee: {
    label: "Ardee platform",
    scene: () => ({
      preset: "ardee", place: "station", lights: "dark",
      items: [it("stage", 0, -0.6, 0, 0, 1), it("pane", 0, 0.6, 0, 0.4, 2), it("ghost", -1, -1.1, 0.4, 0.4), it("ghost", 1.1, -1, -0.3, 0.4), it("seated", -0.9, 3.4, Math.PI), it("seated", 0, 3.5, Math.PI), it("seated", 0.9, 3.4, Math.PI), it("person", 2, 3.9, 3.4)],
    }),
  },
  liveBand: {
    label: "Live band",
    scene: () => ({
      preset: "liveBand",
      items: [
        it("stage", 0, -0.5), it("truss", 0, -1.9, 0, 0.4), { ...it("screen", 0, -2.15, 0, 0.4, 1.4), shows: "map" },
        it("drums", 0, -1.2, 0, 0.4), it("amp", -1.6, -1.3, 0.2, 0.4), it("amp", 1.6, -1.3, -0.2, 0.4),
        it("mic", -0.9, 0.3, 0, 0.4), it("mic", 0.9, 0.3, 0, 0.4), it("keyboard", 2.1, -0.2, -0.4, 0.4),
        it("speaker", -3.4, 0.9, 0.3), it("speaker", 3.4, 0.9, -0.3),
        it("person", -0.9, 0.02, 0, 0.42), it("person", 0.9, 0.02, 0, 0.42),
        it("person", -2.3, 2.7, 2.9), it("person", -1.5, 3.3, 3.2), it("person", -0.4, 2.6, 3), it("person", 1.5, 2.8, -2.9), it("person", 2.3, 3.4, 3.3),
      ],
    }),
  },
};
