import type { AssetKind } from "../../store/session";

export const ASSETS: { kind: AssetKind; label: string }[] = [
  { kind: "stage", label: "Stage" }, { kind: "truss", label: "Truss" }, { kind: "speaker", label: "PA speaker" },
  { kind: "amp", label: "Amp" }, { kind: "drums", label: "Drum kit" }, { kind: "mic", label: "Mic stand" },
  { kind: "keyboard", label: "Keyboard" }, { kind: "screen", label: "Screen" }, { kind: "frame", label: "Photo frame" },
  { kind: "pane", label: "Ghost pane" }, { kind: "projector", label: "Projector" }, { kind: "person", label: "Person" },
];
