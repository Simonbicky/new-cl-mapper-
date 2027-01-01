import type { RailwayState, Spot } from "../../store/session";

/** Where passengers stand on the platform backdrop: x = centre, feet = where their feet touch (fractions). */
export const SPOTS: Record<Spot, { label: string; x: number; feet: number; scale: number }> = {
  door: { label: "Station doorway", x: 0.2, feet: 0.74, scale: 0.42 },
  walk: { label: "Walking the platform", x: 0.48, feet: 0.8, scale: 0.5 },
  bench: { label: "By the bench", x: 0.74, feet: 0.79, scale: 0.46 },
  edge: { label: "Platform edge", x: 0.58, feet: 0.88, scale: 0.6 },
};

/** The real station: based on "Ardee station (1974)" © Albert Bridge, CC BY-SA 2.0 (see public/library/CREDITS.txt). */
export const STATIONS: { id: string | undefined; label: string }[] = [
  { id: "lib:platform-night.jpg", label: "Straight on, night" }, { id: "lib:platform-old.jpg", label: "Straight on, old" },
  { id: "lib:ardee-night.jpg", label: "Real photo, night" }, { id: "lib:ardee-1974.jpg", label: "Real photo, old" }, { id: undefined, label: "Drawing" },
];
/** The same places on the real station, sized to its doors and platform. */
const PHOTO_SPOTS: typeof SPOTS = {
  door: { label: "Station windows", x: 0.25, feet: 0.61, scale: 0.26 },
  walk: { label: "Passenger platform", x: 0.91, feet: 0.85, scale: 0.34 },
  bench: { label: "Goods shed", x: 0.54, feet: 0.57, scale: 0.21 },
  edge: { label: "Platform edge", x: 0.9, feet: 0.98, scale: 0.46 },
};
/** The drawn straight-on platform. Everyone stands side-on along it. */
const FRONT_SPOTS: typeof SPOTS = {
  door: { label: "By the door", x: 0.45, feet: 0.79, scale: 0.35 },
  walk: { label: "Walking the platform", x: 0.24, feet: 0.84, scale: 0.4 },
  bench: { label: "On the bench", x: 0.675, feet: 0.755, scale: 0.285 },
  edge: { label: "By the lamp", x: 0.86, feet: 0.86, scale: 0.42 },
};
const isFront = (id?: string) => !!id && /^lib:platform-/.test(id);
/** A ready-made station, where clips stand at their own full height. */
export const isReady = (id?: string) => !!id && STATIONS.some((s) => s.id === id);
/** Based on the real photo, so it needs its credit. */
export const isArdee = (id?: string) => isReady(id) && !isFront(id);
export const spotsFor = (backdropId?: string) => (isFront(backdropId) ? FRONT_SPOTS : isArdee(backdropId) ? PHOTO_SPOTS : SPOTS);
/** Change the station. Anyone still standing on a marked spot moves to the same one there; anyone dragged elsewhere stays. */
export function changeStation(r: RailwayState, backdropId?: string): Partial<RailwayState> {
  const a = spotsFor(r.backdropId), b = spotsFor(backdropId);
  return { backdropId, showBackdrop: true, passengers: r.passengers.map((p) => { const s = a[p.spot], n = b[p.spot]; return p.x === s.x && p.feet === s.feet ? { ...p, x: n.x, feet: n.feet, scale: p.scale === s.scale ? n.scale : p.scale } : p; }) };
}

export const railwayDefaults = (): RailwayState => ({ showBackdrop: true, passengers: [], action: "walk" });

/** A dusk view of a small 1920s GNR platform, drawn so the mode works before any backdrop photo is added. */
export function drawPlatform(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.7);
  sky.addColorStop(0, "#0b0f1c"); sky.addColorStop(0.6, "#1f2436"); sky.addColorStop(1, "#3a3445");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // distant trees along the old line
  ctx.fillStyle = "#121520";
  for (let i = 0; i < 40; i++) { const x = (i / 40) * W, h = H * (0.08 + 0.05 * Math.sin(i * 1.7) + 0.03 * Math.sin(i * 4.1)); ctx.beginPath(); ctx.ellipse(x, H * 0.6, W * 0.04, h, 0, 0, Math.PI * 2); ctx.fill(); }
  // station building: yellow brick, slate roof, lit doorway
  const bx = W * 0.02, by = H * 0.36, bw = W * 0.34, bh = H * 0.36;
  ctx.fillStyle = "#6b5a3a"; ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = "#2a2730"; ctx.beginPath(); ctx.moveTo(bx - W * 0.02, by); ctx.lineTo(bx + bw / 2, by - H * 0.1); ctx.lineTo(bx + bw + W * 0.02, by); ctx.fill();
  ctx.fillStyle = "#5a4a30"; for (let r = 0; r < 14; r++) ctx.fillRect(bx, by + (r * bh) / 14, bw, 1);
  const door = ctx.createLinearGradient(0, by + bh * 0.35, 0, by + bh); door.addColorStop(0, "#4a3a22"); door.addColorStop(1, "#8a6a3a");
  ctx.fillStyle = door; ctx.fillRect(bx + bw * 0.42, by + bh * 0.35, bw * 0.16, bh * 0.65);
  ctx.fillStyle = "#e7c27a"; for (const wx of [0.12, 0.72]) ctx.fillRect(bx + bw * wx, by + bh * 0.3, bw * 0.14, bh * 0.22);
  // platform, edge stones, track
  ctx.fillStyle = "#2d2b30"; ctx.fillRect(0, H * 0.72, W, H * 0.18);
  ctx.fillStyle = "#4a464c"; ctx.fillRect(0, H * 0.88, W, H * 0.02);
  ctx.fillStyle = "#151417"; ctx.fillRect(0, H * 0.9, W, H * 0.1);
  ctx.strokeStyle = "#5c5a60"; ctx.lineWidth = Math.max(1, H * 0.004);
  for (const y of [0.93, 0.975]) { ctx.beginPath(); ctx.moveTo(0, H * y); ctx.lineTo(W, H * y); ctx.stroke(); }
  // bench and gas lamp
  ctx.fillStyle = "#3b2b1e"; ctx.fillRect(W * 0.67, H * 0.7, W * 0.15, H * 0.02); ctx.fillRect(W * 0.67, H * 0.66, W * 0.15, H * 0.015);
  ctx.fillRect(W * 0.68, H * 0.72, W * 0.008, H * 0.05); ctx.fillRect(W * 0.81, H * 0.72, W * 0.008, H * 0.05);
  ctx.fillStyle = "#1d1c20"; ctx.fillRect(W * 0.9, H * 0.42, W * 0.008, H * 0.32);
  const glow = ctx.createRadialGradient(W * 0.904, H * 0.42, 0, W * 0.904, H * 0.42, H * 0.12);
  glow.addColorStop(0, "rgba(255,210,140,0.85)"); glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow; ctx.fillRect(W * 0.8, H * 0.3, W * 0.2, H * 0.24);
  // nameboard
  ctx.fillStyle = "#1a2a4a"; ctx.fillRect(W * 0.44, H * 0.5, W * 0.16, H * 0.05);
  ctx.fillStyle = "#e8e2d0"; ctx.font = `700 ${Math.round(H * 0.032)}px Georgia, serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("ARDEE", W * 0.52, H * 0.526);
}
