import type { AssetKind } from "../../store/session";

export const ASSETS: { kind: AssetKind; label: string }[] = [
  { kind: "stage", label: "Stage" }, { kind: "truss", label: "Truss" }, { kind: "speaker", label: "PA speaker" },
  { kind: "amp", label: "Amp" }, { kind: "drums", label: "Drum kit" }, { kind: "mic", label: "Mic stand" },
  { kind: "keyboard", label: "Keyboard" }, { kind: "screen", label: "Screen" }, { kind: "frame", label: "Photo frame" },
  { kind: "pane", label: "Ghost pane" }, { kind: "projector", label: "Projector" }, { kind: "person", label: "Person" },
  { kind: "seated", label: "Person sitting" }, { kind: "ghost", label: "Ghost lady" }, { kind: "plinth", label: "White box" }, { kind: "table", label: "Table" },
];

/** Width × height in metres, for the size tags and for standing things on top. */
const SIZES: Partial<Record<AssetKind, [number, number]>> = {
  stage: [6, 0.425], truss: [4.9, 3.35], speaker: [0.56, 0.9], amp: [0.74, 0.56], keyboard: [1.25, 0.92], screen: [2.18, 2.62],
  frame: [0.36, 1.63], pane: [1.24, 0.87], plinth: [0.5, 1], table: [1.2, 0.75],
};
export const sizeOf = (k: AssetKind) => SIZES[k];
