import { describe, expect, it } from "vitest";
import { ASSETS, buildMesh } from "../src/modes/scene/assets";
import { PRESETS } from "../src/modes/scene/presets";
import type { AssetKind } from "../src/store/session";

const kinds: AssetKind[] = ["stage", "truss", "speaker", "amp", "drums", "mic", "keyboard", "screen", "frame", "pane", "projector", "person", "seated", "ghost", "plinth", "table"];

describe("scene", () => {
  it("each preset has at least 3 items", () => {
    for (const id of ["threeFrames", "ardee", "liveBand"] as const) expect(PRESETS[id].scene().items.length).toBeGreaterThanOrEqual(3);
  });
  it("every asset kind builds a mesh", () => {
    for (const k of kinds) expect(() => buildMesh(k)).not.toThrow();
  });
  it("library lists every kind once", () => expect(ASSETS.map((a) => a.kind).sort()).toEqual([...kinds].sort()));
});
