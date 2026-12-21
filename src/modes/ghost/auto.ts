// Guided Pepper's ghost set-up. You choose a space and a device and drag the viewer and the ghost spot;
// this works out where the pane, the picture source, the projector and the black flats must go.
//
// Two rigs:
// - Flat (phone): the source lies flat, the pane leans towards the viewer at 45°. The ghost stands upright
//   at the line where the pane meets the floor. Classic tabletop box.
// - Side (projector): an upright pane turned 45° across the sight line, a rear-projection screen beside it.
//   The screen's reflection appears straight ahead. The NEC can't point down at the floor (10° tilt limit),
//   so in rooms it throws sideways onto the screen.
import type { GhostAuto, GhostSpace, GhostState } from "../../store/session";
import { MATERIALS, NEC, PHONE } from "./optics";

export type V2 = { x: number; z: number };
export type V3 = { x: number; y: number; z: number };

export type Space = {
  id: GhostSpace; label: string; blurb: string;
  room: { w: number; d: number; h: number };
  /** pub: a raised stage at the back */
  stage?: { z0: number; h: number };
  /** tabletop: the box sits on the table; heights are measured from the table top */
  box?: { w: number; d: number; h: number; x: number; z0: number };
  eye: { seated: number; standing: number };
  device: "phone" | "projector"; size: number; material: string;
  viewer: V2; ghost: V2;
};

export const SPACES: Space[] = [
  {
    id: "box", label: "Tabletop box", blurb: "A small box on a table, like the Ardee Railway Box. Phone inside.",
    room: { w: 1.2, d: 1.2, h: 0.8 }, box: { w: 0.27, d: 0.23, h: 0.21, x: 0.6, z0: 0.75 },
    eye: { seated: 0.4, standing: 0.85 }, device: "phone", size: 0.14, material: "acrylic",
    viewer: { x: 0.6, z: 0.2 }, ghost: { x: 0.6, z: 0.98 },
  },
  {
    id: "room", label: "Living room", blurb: "A small room, about 4 × 4.5 m, ceiling 2.4 m. Projector.",
    room: { w: 4, d: 4.5, h: 2.4 }, eye: { seated: 1.15, standing: 1.6 }, device: "projector", size: 1.2, material: "pet",
    viewer: { x: 1.6, z: 0.7 }, ghost: { x: 1.6, z: 3.4 },
  },
  {
    id: "pub", label: "Pub or small stage", blurb: "A 6 × 6 m room with a 3.2 m deep, 40 cm high stage at the back. Projector.",
    room: { w: 6, d: 6, h: 3 }, stage: { z0: 2.8, h: 0.4 }, eye: { seated: 1.15, standing: 1.6 }, device: "projector", size: 1.5, material: "pet",
    viewer: { x: 3, z: 0.6 }, ghost: { x: 3, z: 5.1 },
  },
];
export const spaceOf = (id: GhostSpace) => SPACES.find((s) => s.id === id)!;

export function autoFor(space: GhostSpace): GhostAuto {
  const s = spaceOf(space);
  return { space, device: s.device, viewer: { ...s.viewer }, seated: true, ghost: { ...s.ghost }, size: s.size, side: 1, view: "3d" };
}

/** The ghost state for a space, keeping the chosen clips. */
export function ghostForSpace(space: GhostSpace, keep?: Partial<GhostState>): Partial<GhostState> {
  const s = spaceOf(space), a = autoFor(space);
  return {
    auto: { ...a, photoId: keep?.auto?.photoId }, source: a.device,
    fig: { x: 0.5, y: 0.5, scale: 1, flip: a.device === "phone" },
    pane: { w: 0, h: 0, thicknessMm: s.id === "box" ? 2 : 0.2, angleDeg: 45, material: s.material },
  };
}

export type Rig = {
  kind: "flat" | "side";
  eye: V3; d: V2; p: V2;
  ghost: { corners: V3[]; h: number; w: number; bottom: number; base: V2 };
  pane: { corners: V3[]; w: number; h: number; tilt: number };
  source: { corners: V3[]; w: number; h: number; label: string };
  projector?: { pos: V3; aim: V3; throw: number };
  blocker?: { corners: V3[]; w: number; h: number };
  /** how far the viewer is from the ghost (m) */
  dist: number;
  warnings: string[]; fits: boolean;
};

const add = (a: V2, b: V2, k = 1): V2 => ({ x: a.x + b.x * k, z: a.z + b.z * k });
const at = (p: V2, y: number): V3 => ({ x: p.x, y, z: p.z });
const len = (v: V2) => Math.hypot(v.x, v.z);

/** Floor height at a point (the stage is raised in the pub). */
export function floorAt(s: Space, p: V2) { return s.stage && p.z >= s.stage.z0 ? s.stage.h : 0; }

const inside = (s: Space, p: V2, m = 0.02) => p.x >= -m && p.x <= s.room.w + m && p.z >= -m && p.z <= s.room.d + m;

export function rig(a: GhostAuto): Rig {
  const s = spaceOf(a.space);
  const warnings: string[] = [];
  const eye: V3 = { x: a.viewer.x, y: floorAt(s, a.viewer) + (a.seated ? s.eye.seated : s.eye.standing), z: a.viewer.z };

  // ---- tabletop box: everything is fixed by the box; only the viewer moves
  if (s.box) {
    const b = s.box, d: V2 = { x: 0, z: 1 }, p: V2 = { x: 1, z: 0 };
    const slope = Math.min(b.h / Math.SQRT1_2, b.d / Math.SQRT1_2); // 45° pane that fits the box
    const run = slope * Math.SQRT1_2; // horizontal footprint = height
    const base: V2 = { x: b.x, z: b.z0 + Math.min(b.d, run + b.d * 0.08) };
    const front = add(base, d, -run);
    const L = Math.min(PHONE.screenCm.long / 100, run - 0.01), W = PHONE.screenCm.short / 100;
    const top = run - 0.005, bottom = top - L;
    const half = b.w / 2;
    const corners = (y0: number, y1: number, z0: V2, z1: V2) => [at(add(z0, p, -half), y0), at(add(z0, p, half), y0), at(add(z1, p, half), y1), at(add(z1, p, -half), y1)];
    const srcFar = add(base, d, -bottom), srcNear = add(base, d, -top);
    const dist = len({ x: base.x - eye.x, z: base.z - eye.z });
    if (a.device === "projector") warnings.push("The projector is too big for a tabletop box. Use the phone, or pick a room.");
    if (eye.z > b.z0 - 0.05) warnings.push("The viewer is inside the box area. Move them in front of the table.");
    if (Math.abs(eye.x - b.x) > dist * 0.7) warnings.push("The viewer is far off to the side, so they'll see the pane's edge rather than the ghost. Move them towards the front of the box.");
    return {
      kind: "flat", eye, d, p, dist, warnings, fits: warnings.length === 0,
      ghost: { corners: [at(add(base, p, -W / 2), bottom), at(add(base, p, W / 2), bottom), at(add(base, p, W / 2), top), at(add(base, p, -W / 2), top)], h: L, w: W, bottom, base },
      pane: { corners: corners(0, run, base, front), w: b.w, h: slope, tilt: 45 },
      source: { corners: [at(add(srcNear, p, -W / 2), 0), at(add(srcNear, p, W / 2), 0), at(add(srcFar, p, W / 2), 0), at(add(srcFar, p, -W / 2), 0)], w: W, h: L, label: "Phone, screen up" },
      blocker: { corners: [at(add(front, p, -half), 0), at(add(front, p, half), 0), at(add(front, p, half), b.h * 0.12), at(add(front, p, -half), b.h * 0.12)], w: b.w, h: b.h * 0.12 },
    };
  }

  const sight = { x: a.ghost.x - a.viewer.x, z: a.ghost.z - a.viewer.z };
  const dist = Math.max(0.01, len(sight));
  const d: V2 = { x: sight.x / dist, z: sight.z / dist };
  const p: V2 = { x: d.z * a.side, z: -d.x * a.side }; // towards the source side: +1 = viewer's right
  const base = floorAt(s, a.ghost);

  // ---- phone in a room: a small flat rig at the ghost spot
  if (a.device === "phone") {
    const L = PHONE.screenCm.long / 100, W = PHONE.screenCm.short / 100, top = L + 0.03, bottom = top - L;
    const g = a.ghost, front = add(g, d, -top);
    const half = W / 2 + 0.03;
    warnings.push(`A phone makes a ghost about ${Math.round(L * 100)} cm tall — fine on a table, tiny in a room. Use the projector for a person-sized ghost.`);
    return {
      kind: "flat", eye, d, p, dist, warnings, fits: true,
      ghost: { corners: [at(add(g, p, -W / 2), base + bottom), at(add(g, p, W / 2), base + bottom), at(add(g, p, W / 2), base + top), at(add(g, p, -W / 2), base + top)], h: L, w: W, bottom: base + bottom, base: g },
      pane: { corners: [at(add(g, p, -half), base), at(add(g, p, half), base), at(add(front, p, half), base + top), at(add(front, p, -half), base + top)], w: half * 2, h: top / Math.SQRT1_2, tilt: 45 },
      source: { corners: [at(add(add(g, d, -top), p, -W / 2), base), at(add(add(g, d, -top), p, W / 2), base), at(add(add(g, d, -bottom), p, W / 2), base), at(add(add(g, d, -bottom), p, -W / 2), base)], w: W, h: L, label: "Phone, screen up" },
    };
  }

  // ---- projector: upright pane at 45°, rear-projection screen to the side
  const H = a.size, W = H / 0.75; // the NEC's picture is 4:3
  const gap = W / 2 + 0.15; // screen clear of the pane
  const P = add(a.ghost, d, -gap); // pane centre on the floor plan
  const S = add(P, p, gap); // screen centre
  const u: V2 = { x: (d.x + p.x) * Math.SQRT1_2, z: (d.z + p.z) * Math.SQRT1_2 }; // along the pane
  // pane width: where the rays from the eye to the ghost's left and right edges cross the pane line, plus a margin
  const cross = (t: number) => {
    const g = add(a.ghost, p, t), r = { x: g.x - eye.x, z: g.z - eye.z };
    // solve eye + r k = P + u s
    const det = r.x * -u.z - r.z * -u.x;
    if (Math.abs(det) < 1e-9) return 0;
    return (r.x * (P.z - eye.z) - r.z * (P.x - eye.x)) / det;
  };
  const sA = cross(-W / 2), sB = cross(W / 2);
  const s0 = Math.min(sA, sB) - 0.05, s1 = Math.max(sA, sB) + 0.05;
  const paneTop = base + H + 0.1;
  const throwM = W * NEC.throwRatio;
  const R = add(S, p, throwM + 0.2); // lens to screen, plus half the projector body
  const flatD = -(W / 2 + 0.12);
  const k0 = add(add(P, d, flatD), p, gap - 0.1), k1 = add(add(P, d, flatD), p, gap + throwM + 0.4);
  const blockH = base + H + 0.25;
  const scr = (t: number, y: number) => at(add(S, d, t), y);
  const r: Rig = {
    kind: "side", eye, d, p, dist,
    ghost: { corners: [at(add(a.ghost, p, -W / 2), base), at(add(a.ghost, p, W / 2), base), at(add(a.ghost, p, W / 2), base + H), at(add(a.ghost, p, -W / 2), base + H)], h: H, w: W, bottom: base, base: a.ghost },
    pane: { corners: [at(add(P, u, s0), base), at(add(P, u, s1), base), at(add(P, u, s1), paneTop), at(add(P, u, s0), paneTop)], w: s1 - s0, h: paneTop - base, tilt: 90 },
    source: { corners: [scr(-W / 2, base), scr(W / 2, base), scr(W / 2, base + H), scr(-W / 2, base + H)], w: W, h: H, label: "Rear-projection screen" },
    projector: { pos: at(R, base + H / 2), aim: at(S, base + H / 2), throw: throwM },
    blocker: { corners: [at(k0, 0), at(k1, 0), at(k1, blockH), at(k0, blockH)], w: len({ x: k1.x - k0.x, z: k1.z - k0.z }), h: blockH },
    warnings, fits: true,
  };
  const pts: V2[] = [...r.pane.corners, ...r.source.corners, ...r.blocker!.corners, R].map((c) => ({ x: c.x, z: c.z }));
  if (!pts.every((q) => inside(s, q))) {
    r.fits = false;
    warnings.push(`It doesn't fit on the ${a.side > 0 ? "right" : "left"}: the screen or projector hits a wall. Try the other side, move the ghost towards the middle, or make the ghost smaller.`);
  }
  if (paneTop > s.room.h) { r.fits = false; warnings.push("The pane would be taller than the ceiling. Make the ghost smaller."); }
  const toPane = len({ x: P.x - eye.x, z: P.z - eye.z });
  if (toPane < 1) warnings.push("The viewer is very close to the pane — they'll notice the glass. 2 m or more works best.");
  if (s.stage && a.ghost.z >= s.stage.z0 && Math.min(...[...r.pane.corners, ...r.source.corners, ...r.blocker!.corners].map((c) => c.z)) < s.stage.z0 - 0.01) {
    r.fits = false;
    warnings.push("Part of the rig hangs off the front of the stage. Move the ghost further back, or make it smaller.");
  }
  return r;
}

/** Pick the side with room for the screen and projector, keeping the current one if both fit. */
export function bestSide(a: GhostAuto): 1 | -1 {
  if (a.device !== "projector") return a.side;
  if (rig(a).fits) return a.side;
  const other = { ...a, side: (-a.side) as 1 | -1 };
  return rig(other).fits ? other.side : a.side;
}

/** The biggest ghost (to 1 cm) that fits the room on either side, up to 2.2 m. */
export function biggestThatFits(a: GhostAuto): { size: number; side: 1 | -1 } | null {
  let best: { size: number; side: 1 | -1 } | null = null;
  for (const side of [a.side, -a.side as 1 | -1]) {
    let lo = 0.2, hi = 2.2;
    if (!rig({ ...a, side, size: lo }).fits) continue;
    for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (rig({ ...a, side, size: m }).fits) lo = m; else hi = m; }
    const size = Math.floor(lo * 100) / 100;
    if (!best || size > best.size) best = { size, side };
  }
  return best;
}

/** The projector position decides the side and (by its distance) the ghost size. */
export function fromProjector(a: GhostAuto, pos: V2): GhostAuto {
  const sight = { x: a.ghost.x - a.viewer.x, z: a.ghost.z - a.viewer.z }, dl = Math.max(0.01, len(sight));
  const d = { x: sight.x / dl, z: sight.z / dl }, right = { x: d.z, z: -d.x };
  const rel = { x: pos.x - a.ghost.x, z: pos.z - a.ghost.z };
  const side: 1 | -1 = rel.x * right.x + rel.z * right.z >= 0 ? 1 : -1;
  const across = Math.abs(rel.x * right.x + rel.z * right.z);
  // across = gap + throw + 0.2 = W/2 + 0.15 + 0.47 W + 0.2  →  W
  const W = Math.max(0.3, (across - 0.35) / (0.5 + NEC.throwRatio));
  return { ...a, side, size: Math.min(2.2, Math.max(0.2, +(W * 0.75).toFixed(2))) };
}

/** Rough ghost brightness in nits, for comparing materials. */
export function brightness(a: GhostAuto, material: string, r: Rig): number {
  const refl = MATERIALS.find((m) => m.id === material)?.reflectance ?? 0.05;
  if (a.device === "phone") return PHONE.nits * refl;
  return (NEC.lumens / (r.source.w * r.source.h) / Math.PI) * 0.8 * refl; // rear screen ≈ 0.8 gain
}

export const cm = (m: number) => (m >= 1 ? `${m.toFixed(2)} m` : `${Math.round(m * 100)} cm`);
