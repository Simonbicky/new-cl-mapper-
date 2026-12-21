// The phone's mic as a sound source, so effects move with the band.
export const rms = (buf: Float32Array) => Math.sqrt(buf.reduce((a, v) => a + v * v, 0) / Math.max(1, buf.length));

/** Average a byte spectrum into n bars, each 0–1. */
export function bandLevels(spec: Uint8Array, n: number): number[] {
  const per = spec.length / n;
  return Array.from({ length: n }, (_, i) => {
    let s = 0; const a = Math.floor(i * per), b = Math.floor((i + 1) * per);
    for (let k = a; k < b; k++) s += spec[k];
    return s / Math.max(1, b - a) / 255;
  });
}

let analyser: AnalyserNode | null = null;
let level = 0;
const time = new Float32Array(1024);
const freq = new Uint8Array(512);

/** Ask for the mic (needs a tap on iPhone). Returns false if refused. */
export async function startMic(): Promise<boolean> {
  if (analyser) return true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const ctx = new AudioContext();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024; analyser.smoothingTimeConstant = 0.6;
    ctx.createMediaStreamSource(stream).connect(analyser);
    return true;
  } catch { return false; }
}
export const micOn = () => !!analyser;

/** Smoothed loudness 0–1 (fast attack, slow release, like a VU meter). With no mic, returns 1 so effects still show. */
export function micLevel(): number {
  if (!analyser) return 1;
  analyser.getFloatTimeDomainData(time);
  const v = Math.min(1, rms(time) * 4);
  level = v > level ? v : level * 0.9 + v * 0.1;
  return level;
}
export function micBands(n: number): number[] {
  if (!analyser) return [];
  analyser.getByteFrequencyData(freq);
  return bandLevels(freq.subarray(0, 256), n); // lower half: where the band's energy is
}
