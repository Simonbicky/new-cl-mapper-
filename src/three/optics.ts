// How big and how bright a projected picture is.
export const PROJECTOR = { lumens: 2600, throwRatio: 0.47, shape: 4 / 3 }; // the NEC NP-M260XS
export function picture(distance: number, lumens = PROJECTOR.lumens, throwRatio = PROJECTOR.throwRatio) {
  const w = distance / throwRatio, h = w / PROJECTOR.shape;
  return { w, h, lux: w > 0 ? lumens / (w * h) : 0 };
}
/** How the picture holds up against the light already in the room. */
export function readability(pictureLux: number, roomLux: number) {
  const ratio = pictureLux / Math.max(1, roomLux);
  return ratio >= 15 ? { word: "Strong", ok: true } : ratio >= 5 ? { word: "Readable, blacks look grey", ok: true } : { word: "Washed out: darken the room or move the projector closer", ok: false };
}
/** The light's cone is round, the picture isn't: how wide the cone must be, and where the picture sits in its square. */
export function cone(throwRatio = PROJECTOR.throwRatio) {
  const w = 0.5 / throwRatio, h = w / PROJECTOR.shape, reach = Math.hypot(w, h) * 1.04;
  return { angle: Math.atan(reach), u: w / reach, v: h / reach };
}
