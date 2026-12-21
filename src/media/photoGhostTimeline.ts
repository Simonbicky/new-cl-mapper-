// The motion of a photo ghost: appear, float and breathe, flicker, then drift away as smoke.
export const DURATION = 8; // seconds; a clean loop from black to black

const smooth = (a: number, b: number, t: number) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };

export function ghostTimeline(t: number) {
  const dissolve = smooth(DURATION * 0.75, DURATION, t);
  const flicker = 1 - 0.14 * Math.max(0, Math.sin(t * 23) * Math.sin(t * 7.3)); // faint, irregular
  return {
    alpha: smooth(0, 1.4, t) * (1 - dissolve) * flicker,
    dy: 0.014 * Math.sin(t * 1.3), // fraction of the frame height
    sy: 1 + 0.008 * Math.sin(t * 2.1), // breathing
    dissolve,
  };
}

const FORMATS = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
/** First video format this browser can record (iPhone: mp4; Chrome: webm). */
export const pickMime = (ok: (m: string) => boolean) => FORMATS.find(ok) ?? null;
