import type { GhostState } from "../../store/session";

/** Simon's projector. */
export const NEC = {
  name: "NEC NP-M260XS", lumens: 2600, resolution: "1024 × 768 (4:3)",
  throwRatio: 0.47, tiltMax: 10, body: "398 × 140 × 309.5 mm",
};

/** Image size for a throw distance in metres (width = throw ÷ 0.47, 4:3). */
export function imageSize(throwM: number) {
  const w = throwM / NEC.throwRatio, h = w * 0.75;
  return { w, h, diagIn: Math.hypot(w, h) / 0.0254 };
}

export const tiltWarning = (deg: number) =>
  deg > NEC.tiltMax ? `The NEC is only rated to tilt ${NEC.tiltMax}°. Use a level shelf and move the pane instead.` : null;

/** Largest pane that fits a box. angleDeg is measured up from the floor (45° = classic). */
export function paneFor(box: { w: number; h: number; d: number }, angleDeg: number) {
  const a = (angleDeg * Math.PI) / 180;
  return { w: box.w, h: Math.min(box.h / Math.sin(a), box.d / Math.cos(a)) };
}

/** The ghost sits as far behind the pane as the source is in front of it (mirror). */
export const ghostDistance = (sourceToPane: number) => sourceToPane;

export type Material = { id: string; name: string; reflectance: number; note: string };
// approx. values: plain sheets reflect ~4% per face; coated beam-splitter glass far more
export const MATERIALS: Material[] = [
  { id: "acrylic", name: "Clear acrylic", reflectance: 0.08, note: "Light, cheap, easy to cut. Two faces can give a faint double image — use 2–3 mm." },
  { id: "glass", name: "Float glass", reflectance: 0.08, note: "Flattest, no ripples, but heavy and breakable. Thicker glass shows a stronger double image." },
  { id: "pet", name: "PET film", reflectance: 0.1, note: "Very thin, so almost no double image. Must be stretched tight or it ripples." },
  { id: "teleprompter", name: "Teleprompter glass", reflectance: 0.3, note: "Coated beam-splitter: brightest ghost, costs most. Coated side faces the source." },
];

/** Classic 1920s Ardee railway box model. */
export function ardeeBox(): GhostState {
  const box = { w: 27, h: 21, d: 23 };
  const p = paneFor(box, 45);
  return {
    preset: "ardee", source: "phone", throwM: 0.57, figureCm: 9, view: "plan", box, fig: { x: 0.5, y: 0.62, scale: 0.8, flip: true },
    pane: { w: Math.round(p.w * 10) / 10, h: Math.round(p.h * 10) / 10, thicknessMm: 2, angleDeg: 45, material: "acrylic" },
  };
}

export function projectorRig(): GhostState {
  return {
    preset: "projector", source: "projector", throwM: 0.7, figureCm: 160, view: "plan", fig: { x: 0.5, y: 0.5, scale: 1, flip: true },
    pane: { w: 120, h: 90, thicknessMm: 3, angleDeg: 45, material: "acrylic" },
  };
}

export function phoneInFrame(): GhostState {
  const box = { w: 15, h: 10, d: 12 }; // 6×4 in photo frame box
  const p = paneFor(box, 45);
  return {
    preset: "frame", source: "phone", throwM: 0.57, figureCm: 7, view: "plan", box, fig: { x: 0.5, y: 0.5, scale: 0.9, flip: true },
    pane: { w: p.w, h: Math.round(p.h * 10) / 10, thicknessMm: 1, angleDeg: 45, material: "pet" },
  };
}

export const PHONE = { name: "iPhone 15", screenCm: { long: 14.2, short: 6.6 }, nits: 1000 };

/** Rough ghost brightness in nits (cd/m²) — for comparing set-ups, not a survey. */
export function ghostNits(s: GhostState): number {
  const r = MATERIALS.find((m) => m.id === s.pane.material)?.reflectance ?? 0.08;
  if (s.source === "phone") return PHONE.nits * r;
  const { w, h } = imageSize(s.throwM);
  return (NEC.lumens / (w * h) / Math.PI) * r; // matte white screen, gain 1
}

/** Mirror a point across the pane line (side view). */
export function reflect(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  const vx = p.x - a.x, vy = p.y - a.y, t = vx * ux + vy * uy;
  return { x: 2 * (a.x + t * ux) - p.x, y: 2 * (a.y + t * uy) - p.y };
}
