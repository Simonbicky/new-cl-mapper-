// What the person in a sensory space is doing, turned into something slow. Touch, tilt, one big button and movement in the
// room all become "hands": places that gather light gently and let it go gently. Humming becomes one slow swell.
// Nothing here can jump, however fast someone taps or shouts.
import { listen } from "./bus";

export type Hand = { x: number; y: number; /** 0–1, how much light it has gathered. */ s: number };
type Live = Hand & { tx: number; ty: number; on: boolean; at: number };
/** Up in a bit over half a second, down in about two and a half. */
export const RISE = 0.65, FALL = 2.6;
export const MOST = 8, WAIT = 1600;
/** A finger that lands this far from its light starts a new one. The old one fades where it is, so light never darts about. */
const FAR = 0.2;
let left = 0;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const hands = new Map<string, Live>();
let hum = 0, humTo = 0, humAt = -1e9, breath = 0, guide = 0, heldAt = -1e9, last = -1;
let list: Hand[] = [];

/** Something is at this place (0–1 of the whole picture), or has let go of it. */
export function setHand(id: string, x: number, y: number, on = true, now = performance.now()) {
  if (on && (!Number.isFinite(x) || !Number.isFinite(y))) return;
  const key = String(id).slice(0, 24), h = hands.get(key);
  if (!on) { if (h) h.on = false; return; }
  const tx = clamp(x), ty = clamp(y);
  if (h && h.s >= 0.02 && Math.hypot(h.tx - tx, h.ty - ty) > FAR) {
    if (hands.size >= MOST) { h.on = true; h.at = now; return; } // every light is in use: wait for one to fade
    hands.delete(key); h.on = false; hands.set(`~${left++}`, h);
  } else if (h) { if (h.s < 0.02) { h.x = tx; h.y = ty; } Object.assign(h, { tx, ty, on: true, at: now }); return; }
  if (hands.size >= MOST) return;
  hands.set(key, { x: tx, y: ty, tx, ty, s: 0, on: true, at: now });
}
/** How loud someone is humming or singing, 0–1. */
export function setHum(v: number, now = performance.now()) { if (Number.isFinite(v)) { humTo = clamp(v); humAt = now; } }

/** Moves everything on by the time since last asked. Safe to call for every shape in a frame. */
export function stepPlay(now = performance.now()) {
  if (last < 0) last = now;
  const d = Math.min(0.1, (now - last) / 1000); if (d < 0.003) return; last = now;
  let any = false;
  for (const [k, h] of hands) {
    if (h.on && now - h.at > WAIT) h.on = false; // the other device went away with a finger still down
    h.s = h.on ? Math.min(1, h.s + d / RISE) : Math.max(0, h.s - d / FALL);
    const f = 1 - Math.exp(-d / 0.24), dx = (h.tx - h.x) * f, dy = (h.ty - h.y) * f, cap = Math.min(1, (0.9 * d) / (Math.hypot(dx, dy) || 1)); h.x += dx * cap; h.y += dy * cap;
    any ||= h.on; if (!h.on && h.s <= 0) hands.delete(k);
  }
  const to = now - humAt > 700 ? 0 : humTo; hum += Math.min(d / 0.9, Math.max(-d / 1.8, to - hum));
  // breathing along: in while something is held, out when it's let go, and the circle goes back to its own pace after a rest
  if (any) heldAt = now;
  breath = clamp(breath + (any ? d / 4 : -d / 6)); guide = clamp(guide + (now - heldAt < 12000 ? d / 1.5 : -d / 4));
  list = [...hands.values()].map(({ x, y, s }) => ({ x, y, s: s * s * (3 - 2 * s) }));
}
export const handsNow = () => list;
export const humNow = () => hum * hum * (3 - 2 * hum);
/** The held breath (0 out, 1 in), and how far to follow it rather than the clock. */
export const breathNow = () => ({ at: breath * breath * (3 - 2 * breath), follow: guide });
export const resetPlay = () => { hands.clear(); list = []; hum = humTo = breath = guide = 0; humAt = heldAt = -1e9; last = -1; };

if (typeof window !== "undefined") listen((m) => { if (m.type === "touch") setHand(m.id ?? "one", m.x, m.y, m.on ?? true); else if (m.type === "hum") setHum(m.v); });
