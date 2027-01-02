// One place for every saved shape of data, so modes and storage agree.
export type ModeId = "frames" | "ghost" | "scene" | "fx" | "railway";
export type Pt = { x: number; y: number }; // 0–1 fractions of the stage
export type Quad = [Pt, Pt, Pt, Pt]; // TL, TR, BR, BL

export type ShapeId =
  | "rect" | "rounded" | "circle" | "triangle" | "rtriangle" | "diamond" | "pentagon" | "hexagon" | "octagon"
  | "arch" | "gothic" | "ring" | "border" | "oval-frame" | "shield" | "tombstone"
  | "star" | "star6" | "heart" | "cross" | "arrow" | "chevron" | "crescent" | "cloud" | "speech" | "bolt" | "drop";
/** "frame" is a rectangle drawn as a wooden picture frame; every other kind is a ShapeId. */
export type SurfaceKind = "frame" | ShapeId;
export type Fit = "fit" | "fill" | "stretch";

/** Part of a video (seconds), its speed, and how late it runs (seconds). */
export type ClipSet = { in?: number; out?: number; speed?: number; late?: number };
/** What a shape (or one window of it) shows. */
export type ColourFill = { style: "solid" | "linear" | "radial"; a: string; b: string; angle: number };
export type Content = { kind: "media" | "colour" | "effects" | "none"; mediaId?: string; fit?: Fit; clip?: ClipSet; colour?: ColourFill; effects?: Effect[] };
/** A window inside a multi-window frame, in 0–1 of the shape's own box. */
export type Cell = { id: string; x: number; y: number; w: number; h: number; shape: ShapeId; content: Content };
/** A mask in 0–1 of the shape's own box. "free" masks use points; the rest fill their box. */
export type Mask = {
  id: string; shape: ShapeId | "free"; x: number; y: number; w: number; h: number; rot: number;
  points?: Pt[]; mode: "hide" | "keep"; feather: number; on: boolean;
};

export type Surface = {
  id: string; name: string; kind: SurfaceKind; corners: Quad; mediaId?: string;
  fit: Fit; opacity: number; brightness: number;
  blend: "normal" | "screen"; locked: boolean;
  /** Whole-shape content. Older saves only have mediaId/fit. */
  content?: Content;
  layout?: string; margin?: number; gap?: number; mat?: string; cells?: Cell[];
  masks?: Mask[];
  /** Soft edge round the whole shape, 0–0.2 of its size. */
  soft?: number;
  /** A shape drawn by hand: its outline in 0–1 of its box (overrides kind). */
  outline?: Pt[];
  /** Mesh warp: a grid of points on the stage (0–1), row by row, for bending onto curved things. */
  mesh?: { cols: number; rows: number; pts: Pt[] };
  /** The real frame's size in cm, when the shape was made from one. */
  real?: { w: number; h: number };
  /** One side of a 3D box: which box, and which way it faces. Sides of a box move together. */
  box?: string; face?: "front" | "top" | "left" | "right" | "round" | "ball";
  /** Part of something round, and how deep its curve is as a share of its height. */ round?: "side" | "lid" | "ball"; deep?: number;
  /** Eyes. On anything. */ googly?: boolean;
};
export type FramesState = {
  surfaces: Surface[]; test: boolean; blackout: boolean; sel?: string; selCorner?: number;
  selCell?: string; selMask?: string; maskDraft?: Pt[];
  /** Drawing a new shape by tapping its corners on the stage (0–1 of the stage). */
  shapeDraft?: Pt[];
  /** What shows behind the shapes: black (for projecting), a photo, or a 3D scene from the Scene tab. */
  /** The two lines for measuring the projection are showing. */
  ruler?: boolean;
  /** Shapes picked for Line up, and whether taps on the stage pick them. */
  pick?: string[]; picking?: boolean;
  bg?: { kind: "none" | "photo" | "camera" | "scene"; photoId?: string; fit?: "fit" | "fill"; scene?: string; view?: "audience" | "front" | "side" | "top"; inPerform?: boolean };
};

export type GhostState = {
  preset: string; source: "projector" | "phone"; throwM: number;
  pane: { w: number; h: number; thicknessMm: number; angleDeg: number; material: string };
  box?: { w: number; h: number; d: number }; mediaId?: string; backdropId?: string; figureCm: number;
  view: "plan" | "preview" | "output"; fig: { x: number; y: number; scale: number; flip: boolean };
  /** Guided set-up: pick a space and device, drag the viewer and ghost; the rig is worked out from these. */
  auto?: GhostAuto;
  /** Answers so far while the set-up questions are being asked (no auto yet). */
  setup?: { step: number; device?: "phone" | "projector"; space?: GhostSpace; seated?: boolean };
};
export type GhostSpace = "box" | "room" | "pub";
export type GhostAuto = {
  space: GhostSpace; device: "phone" | "projector";
  /** Positions on the floor plan in metres: x across, z from the audience end (0) to the back. */
  viewer: { x: number; z: number }; seated: boolean; ghost: { x: number; z: number };
  /** Ghost height in metres (projector set-ups). */
  size: number; side: 1 | -1;
  photoId?: string; view: "plan" | "3d" | "eye" | "output";
  /** Light in the room (lux) for the viewer's view; names on the 3D view; where people can stand. */
  lux?: number; names?: boolean; seats?: boolean;
};

export type AssetKind = "stage" | "truss" | "speaker" | "amp" | "drums" | "mic" | "keyboard" | "screen" | "frame" | "pane" | "projector" | "person" | "seated" | "ghost" | "plinth" | "table";
export type SceneItem = { id: string; kind: AssetKind; x: number; y?: number; z: number; rot: number; scale: number; mediaId?: string;
  /** Projectors: what they throw when no media is picked, degrees of tilt, lamp off, and the model's figures. */
  shows?: "map" | "grid"; tilt?: number; off?: boolean; lumens?: number; throwRatio?: number };
export type ScenePlace = "drape" | "white" | "brick" | "station";
export type SceneState = { preset: string; items: SceneItem[]; sel?: string; add?: AssetKind; cam?: { view: "front" | "top" | "side" | "audience" | "projector" | "person"; n: number };
  place?: ScenePlace; lights?: "dark" | "dim" | "bright"; noHaze?: boolean; sizes?: boolean };

export type EffectId = "wash" | "strobe" | "pulse" | "chase" | "sweep" | "sparkle" | "text" | "rainbow" | "scanner" | "fire" | "glitch" | "bars" | "media"
  | "plasma" | "tunnel" | "spiral" | "stripes" | "checker" | "starfield" | "snow" | "rain" | "smoke" | "bubbles"
  | "spotlight" | "outline" | "lightning" | "breathe" | "confetti" | "ripple"
  | "lasers" | "aurora" | "disco" | "kaleido" | "vortex" | "hex" | "matrix" | "water" | "fireflies" | "embers" | "lava" | "petals" | "meteors"
  | "bubbletube" | "fibre" | "oil" | "jelly" | "clouds" | "drift" | "swing" | "breath" | "touch" | "band" | "words" | "koi" | "meadow" | "silk" | "garden" | "lanterns" | "burst" | "dance" | "facet" | "trace" | "hollow" | "blocks" | "lines"
  | "fireworks" | "hearts" | "wisps" | "eyes" | "bats" | "candle" | "static" | "scope";
export type Blend = "screen" | "add" | "multiply" | "normal";
export type FontId = "modern" | "poster" | "elegant" | "classic" | "script" | "hand" | "type" | "neon" | "spooky" | "gothic" | "dancing" | "brush" | "romantic" | "heavy" | "disco" | "comic" | "celtic" | "slab";
export type TextMove = "scroll" | "still" | "pulse" | "bounce" | "wave" | "type" | "words" | "fade" | "zoom" | "flicker" | "glitch";
export type TextStyle = "glow" | "plain" | "outline" | "rainbow";
export type Effect = { id: EffectId; color: string; speed: number; intensity: number; text?: string; font?: FontId; move?: TextMove; style?: TextStyle; textSize?: number; blend?: Blend; react?: boolean; mediaId?: string; /** For a wedding look, which one; for words, what they say. */ look?: LookId; card?: Card; /** The band's own video (mediaId): on each backdrop rather than across them, and all of it rather than filling the cloth. */ each?: boolean; whole?: boolean; /** A look in other colours (its own, the couple's, or a pair from the list), and how fast it runs. */ pal?: string; pace?: number };
/** The looks for a wedding night, and words to put over them. */
export type LookId = "names" | "first" | "fairy" | "party" | "disco" | "rock" | "trad" | "finale"
  | "silk" | "gold" | "night" | "champagne" | "lasers" | "eq" | "hearts" | "flames" | "tunnel" | "cubes" | "bars" | "retro";
export type Design = "gold" | "signature" | "neon" | "bulbs" | "retro" | "block" | "party" | "clean";
export type Card = { id: string; words: string; design: Design; /** Instead of the design's own. */ font?: FontId; /** 1 fits the backdrop. */ size: number; where: "auto" | "all" | "middle" | "each"; high: "top" | "mid" | "low"; move: "still" | "beat" | "scroll"; colour: "design" | "theirs" | "white" };
export type FxShape = { id: string; points: Pt[]; effects: Effect[] };
export type FxState = { backdropId?: string; bpm: number; shapes: FxShape[]; sel?: string; tool?: "select" | "draw" | "rect"; draft?: Pt[] };

export type Spot = "bench" | "walk" | "door" | "edge";
export type Passenger = { id: string; mediaId: string; spot: Spot; x: number; feet: number; scale: number; flip: boolean };
export type RailwayState = { backdropId?: string; showBackdrop: boolean; passengers: Passenger[]; sel?: string; action: "walk" | "wave" | "bench" | "tip" };

/** What one shape shows in a cue (its position is left alone). */
export type SurfaceLook = Pick<Surface, "id" | "content" | "mediaId" | "fit" | "opacity" | "brightness" | "mat" | "masks" | "soft" | "googly"> & { cells?: { id: string; content: Content; shape: ShapeId }[] };
export type Cue = {
  id: string; name: string; fade: number; mode: ModeId;
  /** A small picture for its button, and the button's colour. */ thumb?: string; colour?: string;
  frames: { surfaces: SurfaceLook[]; blackout: boolean };
  fx: { id: string; effects: Effect[] }[];
  ghostMediaId?: string;
  /** Seconds to play before moving on by itself; empty or 0 waits for GO. */
  hold?: number;
  /** "stop": fade to black when its time is up, instead of moving on. */
  end?: "stop";
  /** A combined cue: these steps play in turn, each with its own fade and time. */
  steps?: Cue[];
};
/** What a MIDI message does, and the message. Channels count from 1. */
export type MidiDo = { act: "go" | "back" | "stop" | "hold" | "blackout" } | { act: "cue" | "scene"; id: string } | { act: "pad"; id: import("../live/pads").PadId };
/** A wedding band's show. Kept apart from cues, so changing the couple never means changing a cue. */
export type Band = {
  /** The couple, the date as they'd write it, their colours, and whether effects should use them. */ a?: string; b?: string; date?: string; c1?: string; c2?: string; tint?: boolean;
  /** Words ready to show. Left out until one is changed. */ cards?: Card[];
  /** When the band is back on (clock time, ms), and what was up before the break. */ breakEnd?: number; before?: { look?: LookId; tune?: { pal?: string; pace?: number }; clip?: { id: string; each?: boolean; whole?: boolean }; card: Card | null };
  /** From older shows: how easily the mic counts something as a kick, 0–1. */ sense?: number;
};
/** A sensory space. The three comfort settings are 0–1; 0.5 movement is the speed things were made at. */
export type Sensory = {
  on?: boolean; bright?: number; pace?: number; colour?: number; /** One low, still light instead of everything. */ quiet?: boolean;
  /** What's showing, and what the controller may offer (none: everything). */ room?: string; choices?: string[];
  /** How loud soft notes are, 0–1. Off to begin with. */ sound?: number;
};
export type MidiBind = { type: "note" | "pc" | "cc"; ch: number; num: number; do: MidiDo };
/** A saved list of cues, kept apart from the list being worked on. (Not the 3D scene.) */
export type CueScene = { id: string; name: string; cues: Cue[]; loop?: boolean; song?: Song };
/** A cue placed on a song: it has landed by `at` seconds. */
export type Mark = { id: string; cue: string; at: number };
/** A scene's timeline. peaks: the waveform, 0 to 99. early: seconds the cues run ahead when MIDI starts it. No mediaId: just time, no sound. */
export type Song = { mediaId?: string; name: string; dur: number; peaks?: number[]; marks: Mark[]; early?: number };
/** Applies to the whole picture when performing or in the output window. */
export type OutputSettings = { flipH: boolean; flipV: boolean; rotate: 0 | 90 | 180 | 270; brightness: number; /** Shape outlines on the projector while lining up. */ guides?: boolean };

export type Session = {
  id: string; name: string; mode: ModeId; updated: number;
  frames: FramesState; ghost: GhostState; scene: SceneState; fx: FxState; railway: RailwayState;
  cues?: Cue[]; cueIdx?: number; cueLoop?: boolean;
  scenes?: CueScene[]; /** The scene GO, Back and cueIdx are working through; none means the cue list. */ playing?: string;
  /** The scene tab being looked at, and the first tab's name. */ page?: string; mainName?: string; mainSong?: Song;
   output?: OutputSettings; snap?: boolean; band?: Band; sensory?: Sensory;
  midi?: MidiBind[]; /** What program numbers pick by themselves: cues unless set, scenes, or nothing. */ midiPrograms?: false | "scene";
  /** Looping: the setting for every video, and videos that differ from it (by library id). */
  loopAll?: boolean; loops?: Record<string, boolean>;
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

/** Nothing has been made in this show yet, so there is nothing worth saving before starting again. Unsure counts as "not blank". */
export function isBlank(s: Session): boolean {
  const body = ({ id: _i, name: _n, mode: _m, updated: _u, ...rest }: Session) => JSON.stringify(rest);
  return body(s) === body(newSession());
}

/** An empty show on the Map, named by date and time so it is easy to find in Saved shows. */
export function blankSession(now = new Date()): Session {
  const when = now.toLocaleString("en-IE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
  return { ...newSession("frames"), name: `Show ${when}` };
}
