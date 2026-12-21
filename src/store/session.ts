// One place for every saved shape of data, so modes and storage agree.
export type ModeId = "frames" | "ghost" | "scene" | "fx" | "railway";
export type Pt = { x: number; y: number }; // 0–1 fractions of the stage
export type Quad = [Pt, Pt, Pt, Pt]; // TL, TR, BR, BL

export type SurfaceKind = "frame" | "rect" | "circle" | "triangle";
export type Surface = {
  id: string; name: string; kind: SurfaceKind; corners: Quad; mediaId?: string;
  fit: "fit" | "fill" | "stretch"; opacity: number; brightness: number;
  blend: "normal" | "screen"; locked: boolean;
};
export type FramesState = { surfaces: Surface[]; test: boolean; blackout: boolean; sel?: string; selCorner?: number };

export type GhostState = {
  preset: string; source: "projector" | "phone"; throwM: number;
  pane: { w: number; h: number; thicknessMm: number; angleDeg: number; material: string };
  box?: { w: number; h: number; d: number }; mediaId?: string; backdropId?: string; figureCm: number;
  view: "plan" | "preview" | "output"; fig: { x: number; y: number; scale: number; flip: boolean };
};

export type AssetKind = "stage" | "truss" | "speaker" | "amp" | "drums" | "mic" | "keyboard" | "screen" | "frame" | "pane" | "projector" | "person";
export type SceneItem = { id: string; kind: AssetKind; x: number; y?: number; z: number; rot: number; scale: number; mediaId?: string };
export type SceneState = { preset: string; items: SceneItem[]; sel?: string; add?: AssetKind; cam?: { view: "front" | "top" | "side" | "audience"; n: number } };

export type EffectId = "wash" | "strobe" | "pulse" | "chase" | "sweep" | "sparkle" | "text" | "rainbow" | "scanner" | "fire" | "glitch" | "bars" | "media";
export type Blend = "screen" | "add" | "multiply" | "normal";
export type Effect = { id: EffectId; color: string; speed: number; intensity: number; text?: string; blend?: Blend; react?: boolean; mediaId?: string };
export type FxShape = { id: string; points: Pt[]; effects: Effect[] };
export type FxState = { backdropId?: string; bpm: number; shapes: FxShape[]; sel?: string; tool?: "select" | "draw" | "rect"; draft?: Pt[] };

export type Spot = "bench" | "walk" | "door" | "edge";
export type Passenger = { id: string; mediaId: string; spot: Spot; x: number; feet: number; scale: number; flip: boolean };
export type RailwayState = { backdropId?: string; showBackdrop: boolean; passengers: Passenger[]; sel?: string; action: "walk" | "wave" | "bench" | "tip" };

export type Session = {
  id: string; name: string; mode: ModeId; updated: number;
  frames: FramesState; ghost: GhostState; scene: SceneState; fx: FxState; railway: RailwayState;
};

export const uid = () => Math.random().toString(36).slice(2, 10);

export function newSession(mode: ModeId = "frames"): Session {
  return {
    id: uid(), name: "Untitled show", mode, updated: Date.now(),
    frames: { surfaces: [], test: false, blackout: false },
    ghost: {
      preset: "custom", source: "projector", throwM: 0.57, figureCm: 9, view: "plan", fig: { x: 0.5, y: 0.5, scale: 1, flip: true },
      pane: { w: 60, h: 45, thicknessMm: 3, angleDeg: 45, material: "acrylic" },
    },
    scene: { preset: "blank", items: [] },
    fx: { bpm: 120, shapes: [] },
    railway: { showBackdrop: true, passengers: [], action: "walk" },
  };
}
