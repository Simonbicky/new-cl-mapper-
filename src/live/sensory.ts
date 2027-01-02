// A sensory space: slow, predictable light that the person in the room controls.
// While it's on, nothing the app draws may flash, effects stop chasing sound, and changes fade.
import { makeEffect } from "../modes/fx/effects";
import type { Effect, EffectId, Sensory, Session, Surface } from "../store/session";
import { backdropOf } from "./band";
import { listen } from "./bus";

export type RoomId = "jelly" | "tubes" | "fibre" | "oil" | "clouds" | "drift" | "water" | "swing" | "breath" | "touch";
export const ROOMS: { id: RoomId; label: string; icon: string; effects: () => Effect[] }[] = [
  { id: "touch", label: "Touch light", icon: "👆", effects: () => [makeEffect("touch", "#5ec8ff")] },
  { id: "tubes", label: "Bubble tubes", icon: "🫧", effects: () => [makeEffect("bubbletube", "#3fa9ff")] },
  { id: "jelly", label: "Jellyfish", icon: "🪼", effects: () => [makeEffect("jelly", "#6f9bff")] },
  { id: "fibre", label: "Light strands", icon: "✨", effects: () => [makeEffect("fibre", "#8f7bff")] },
  { id: "oil", label: "Oil wheel", icon: "🎨", effects: () => [makeEffect("oil", "#e0468f")] },
  { id: "swing", label: "Pendulums", icon: "🔵", effects: () => [makeEffect("swing", "#4fd1c5")] },
  { id: "clouds", label: "Clouds", icon: "☁️", effects: () => [makeEffect("clouds", "#7fb2e5")] },
  { id: "water", label: "Water", icon: "💧", effects: () => [makeEffect("water", "#3ec8ff", { speed: 0.5, intensity: 0.8 })] },
  { id: "drift", label: "Slow colour", icon: "🌈", effects: () => [makeEffect("drift", "#4c7dff")] },
  { id: "breath", label: "Breathing", icon: "🌬️", effects: () => [makeEffect("breath", "#62d0c0")] },
];
export const isRoom = (v: unknown): v is RoomId => ROOMS.some((r) => r.id === v);
/** The effects that run on real seconds rather than the beat. */
const SLOW = new Set<EffectId>(["bubbletube", "fibre", "oil", "jelly", "clouds", "drift", "swing", "breath", "touch"]);
/** These flash, jump or twinkle fast. In a sensory space a slow drift of the same colour takes their place. */
export const FLASHY = new Set<EffectId>(["strobe", "pulse", "chase", "checker", "lightning", "glitch", "static", "burst", "fireworks", "sparkle", "matrix", "bars", "scope", "candle", "fire", "disco", "blocks", "lines", "bats", "eyes",
  // strong stripes and sweeping light bother some people as much as flashing does
  "stripes", "spiral", "tunnel", "hex", "scanner", "lasers", "sweep", "ripple"]);
const CALM_MOVES = new Set(["still", "scroll", "wave", "fade"]);

let cur: Sensory = {};
export const setSensory = (s: Sensory | undefined) => { cur = s ?? {}; };
export const sensoryOn = () => !!cur.on;
export const isQuiet = () => !!cur.on && !!cur.quiet;
const unit = (v: number | undefined, d: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v!)) : d);
export const comfort = (s: Sensory = cur) => ({ bright: unit(s.bright, 0.7), pace: unit(s.pace, 0.5), colour: unit(s.colour, 0.8) });
/** How fast things move: 0 is completely still, the middle is the speed they were made at. */
export const paceRate = (p: number) => (p <= 0.5 ? p * 2 : 1 + (p - 0.5) * 1.6);
/** Never brighter or stronger than the picture as made. 15% is the least, so a wall is never lost by accident. */
export function calmFilter(brightness: number, s: Sensory): string {
  if (s.quiet) return "brightness(0.7) saturate(0.9)"; // its own low light, whatever the sliders say
  const c = comfort(s);
  return `brightness(${+(Math.min(1, brightness) * (0.15 + 0.85 * c.bright)).toFixed(3)}) saturate(${+(c.colour * 1.1).toFixed(3)})`;
}

// Seconds for the slow effects, added up as they go so moving the slider never makes a picture jump. Breathing keeps real time.
let paced = (Date.now() / 1000) % 10000, real = paced, last = -1, held: number | null = null;
export const isSlow = (id: EffectId) => SLOW.has(id);
export function slowTime(id: EffectId, now = performance.now()): number {
  if (held !== null) return held;
  if (last < 0) last = now;
  const d = Math.min(0.5, Math.max(0, (now - last) / 1000)); last = now; real += d; paced += d * (cur.on ? paceRate(comfort().pace) : 1);
  return id === "breath" ? real : paced;
}
/** For tests and pictures. */
export const holdTime = (t: number | null) => { held = t; };

/** What an effect becomes in a sensory space. */
export function gentle(e: Effect): Effect {
  if (!cur.on) return e;
  if (FLASHY.has(e.id)) return { ...e, id: "drift", react: false, speed: 1, blend: undefined };
  const slow = { ...e, react: false, speed: Math.min(1, e.speed) };
  return e.id === "text" && e.move && !CALM_MOVES.has(e.move) ? { ...slow, move: "still" } : slow;
}

// touches, as 0–1 of the whole picture
export type Touch = { x: number; y: number; at: number };
export const TOUCH_MS = 6000;
let touches: Touch[] = [];
export function addTouch(x: number, y: number, now = performance.now()) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const p = touches.at(-1); if (p && now - p.at < 250 && Math.hypot(p.x - x, p.y - y) < 0.018) return; // a resting finger doesn't pile up light
  touches = [...touches.filter((t) => now - t.at < TOUCH_MS).slice(-69), { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)), at: now }];
}
export const touchesNow = (now = performance.now()) => touches.filter((t) => now - t.at < TOUCH_MS);
if (typeof window !== "undefined") listen((m) => { if (m.type === "touch") addTouch(m.x, m.y); });

/** Put a room on the biggest shape, whatever is selected, or on a new one that fills the picture. */
export function roomOn(s: Session, id: RoomId, blankShape: () => Surface): Partial<Session> {
  const f = s.frames, r = ROOMS.find((x) => x.id === id)!, to = backdropOf(f.surfaces.filter((x) => !x.cells));
  const shape = { ...(to ?? blankShape()), content: { kind: "effects" as const, effects: r.effects() }, mediaId: undefined };
  return { mode: "frames", sensory: { ...s.sensory, on: true, quiet: false, room: id }, frames: { ...f, blackout: false, surfaces: to ? f.surfaces.map((x) => (x.id === to.id ? shape : x)) : [...f.surfaces, shape] } };
}
/** The choices a controller offers: the ones picked, or all of them. */
export const offered = (s: Sensory | undefined) => { const c = s?.choices?.filter(isRoom); return c?.length ? ROOMS.filter((r) => c.includes(r.id)) : ROOMS; };
/** Only comfort settings, and only sensible ones: these arrive from another device. */
export function safeComfort(p: unknown): Partial<Sensory> {
  const o = (p && typeof p === "object" ? p : {}) as Record<string, unknown>, out: Partial<Sensory> = {};
  for (const k of ["bright", "pace", "colour"] as const) if (typeof o[k] === "number" && Number.isFinite(o[k])) out[k] = Math.min(1, Math.max(0, o[k] as number));
  return out;
}
