export type GhostLook = { tint: [number, number, number]; sat: number; lift: number };
export const LOOKS: Record<"cold" | "sepia" | "natural", GhostLook> = {
  cold: { tint: [0.86, 0.95, 1.12], sat: 0.15, lift: 0.55 },
  sepia: { tint: [1.12, 0.98, 0.8], sat: 0.1, lift: 0.5 },
  natural: { tint: [1, 1, 1], sat: 0.85, lift: 0.3 },
};

/** Soft edge between person and background (mask confidence 0–1). */
export const maskAlpha = (m: number) => { const t = Math.min(1, Math.max(0, (m - 0.35) / 0.4)); return t * t * (3 - 2 * t); };

/** In place: keep the person, lift and tint them into a pale ghost, turn everything else pure black. */
export function ghostify(px: Uint8ClampedArray, mask: Float32Array, look: GhostLook) {
  const [tr, tg, tb] = look.tint, L = look.lift;
  for (let i = 0, p = 0; i < mask.length; i++, p += 4) {
    const a = maskAlpha(mask[i]);
    if (a === 0) { px[p] = px[p + 1] = px[p + 2] = 0; continue; }
    const r = px[p] / 255, g = px[p + 1] / 255, b = px[p + 2] / 255;
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    const up = (v: number) => 1 - (1 - v) * (1 - L); // screen-style lift: darks rise, highlights stay
    const mix = (c: number) => up(y + (c - y) * look.sat);
    px[p] = Math.min(255, mix(r) * tr * a * 255);
    px[p + 1] = Math.min(255, mix(g) * tg * a * 255);
    px[p + 2] = Math.min(255, mix(b) * tb * a * 255);
  }
}

export type Box = { x: number; y: number; w: number; h: number };

/** Bounding box of mask pixels that are confidently the person, or null when nobody is there. */
export function personBox(mask: Float32Array, W: number, H: number, thr = 0.5): Box | null {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mask[y * W + x] > thr) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** A crop of the given width/height shape around the person, with headroom, kept inside the picture. */
export function cropFor(b: Box, W: number, H: number, aspect: number): Box {
  let h = Math.max(b.h * 1.3, (b.w * 1.3) / aspect), w = h * aspect;
  if (w > W) { w = W; h = W / aspect; }
  if (h > H) { h = H; w = H * aspect; }
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2 - b.h * 0.04;
  return { x: Math.min(W - w, Math.max(0, cx - w / 2)), y: Math.min(H - h, Math.max(0, cy - h / 2)), w, h };
}

/** In place: prev becomes a blend of itself and next (k = weight of the new frame). Calms edge flicker. */
export function smoothMask(prev: Float32Array, next: Float32Array, k: number) {
  for (let i = 0; i < prev.length; i++) prev[i] += (next[i] - prev[i]) * k;
}

/** Move a crop towards a target, ignoring small jitters (under 6% of its width). */
export function easeBox(cur: Box, want: Box, k: number): Box {
  const d = Math.max(Math.abs(want.x - cur.x), Math.abs(want.y - cur.y), Math.abs(want.w - cur.w), Math.abs(want.h - cur.h));
  if (d < cur.w * 0.06) return cur;
  return { x: cur.x + (want.x - cur.x) * k, y: cur.y + (want.y - cur.y) * k, w: cur.w + (want.w - cur.w) * k, h: cur.h + (want.h - cur.h) * k };
}
