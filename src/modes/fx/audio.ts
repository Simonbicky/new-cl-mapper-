// The phone's mic as a sound source, so effects move with the band.
import { kickFinder } from "../../live/band";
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

// kick drum: everything above it is filtered off, then listened to on its own
let lowEnd: AnalyserNode | null = null, kickTimer = 0;
const low = new Float32Array(8192), kicks = new Set<(v: number) => void>();
let sense = 0.5;
export const setKickSense = (v = 0.5) => { sense = v; };
/** Told each time the mic hears a kick, with how hard it was (0–1). */
export const onKick = (fn: (v: number) => void) => { kicks.add(fn); return () => { kicks.delete(fn); }; };
function hearKicks(ac: AudioContext, src: AudioNode) {
  const cut = () => { const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 85; f.Q.value = 0.7; return f; };
  const a = cut(), b = cut(); lowEnd = ac.createAnalyser(); lowEnd.fftSize = low.length;
  src.connect(a).connect(b).connect(lowEnd);
  // a busy picture can hold this up, so each time it goes through everything heard since the last, a hundredth of a second at a time
  const find = kickFinder(), step = Math.round(ac.sampleRate / 100); let upTo = ac.currentTime;
  kickTimer = window.setInterval(() => { if (!lowEnd) return; const now = ac.currentTime, fresh = Math.min(low.length, Math.floor((now - upTo) * ac.sampleRate)), n = Math.floor(fresh / step); if (n < 1) return; lowEnd.getFloatTimeDomainData(low);
    for (let i = 0; i < n; i++) { const from = low.length - fresh + i * step, v = find(rms(low.subarray(Math.max(0, from - step), from + step)), (upTo + (i * step) / ac.sampleRate) * 1000, sense); if (v) kicks.forEach((f) => f(v)); }
    upTo = now - (fresh - n * step) / ac.sampleRate; }, 12);
}

let analyser: AnalyserNode | null = null;
let level = 0;
const time = new Float32Array(1024);
const freq = new Uint8Array(512);

let stream: MediaStream | null = null;
let ctx: AudioContext | null = null;
let starting: Promise<boolean> | null = null;
const listeners = new Set<() => void>();
/** Told whenever the mic goes on or off, so every mic button agrees. */
export const onMic = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

/** Ask for the mic (needs a tap on iPhone). Returns false if refused. */
export function startMic(): Promise<boolean> {
  if (analyser) return Promise.resolve(true);
  return (starting ??= open().finally(() => { starting = null; })); // a second tap while it asks must not open a second mic
}
async function open(): Promise<boolean> {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    ctx = new AudioContext();
    const a = ctx.createAnalyser();
    a.fftSize = 1024; a.smoothingTimeConstant = 0.6;
    const src = ctx.createMediaStreamSource(stream); src.connect(a);
    try { hearKicks(ctx, src); } catch { /* the rest still follows the volume */ }
    stream.getTracks().forEach((t) => { t.onended = stopMic; }); // unplugged, or the phone took it away
    analyser = a;
    listeners.forEach((f) => f());
    return true;
  } catch { stopMic(); return false; }
}
/** Let go of the mic completely, so the phone's mic light goes out. Effects go back to full strength. */
export function stopMic() {
  stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
  ctx?.close().catch(() => {});
  clearInterval(kickTimer); lowEnd = null;
  stream = null; ctx = null; analyser = null; level = 0;
  listeners.forEach((f) => f());
}
/** Sound passed on from the editing window, for the projector window. */
let passed: { level: number; bands: number[]; at: number } | null = null;
export const passSound = (s: { on: boolean; level: number; bands: number[] }) => { passed = s.on ? { level: s.level, bands: s.bands, at: performance.now() } : null; };
const fresh = () => (passed && performance.now() - passed.at < 1000 ? passed : null);
export const micOn = () => !!analyser || !!fresh();
let heard = -1;

/** Smoothed loudness 0–1 (fast attack, slow release, like a VU meter). With no mic, returns 1 so effects still show. */
export function micLevel(): number {
  if (!analyser) return fresh()?.level ?? 1;
  if (performance.now() - heard < 8) return level; // several readers in one frame get the same answer
  heard = performance.now();
  analyser.getFloatTimeDomainData(time);
  const v = Math.min(1, rms(time) * 4);
  level = v > level ? v : level * 0.9 + v * 0.1;
  return level;
}
export function micBands(n: number): number[] {
  if (!analyser) return fresh()?.bands ?? [];
  analyser.getByteFrequencyData(freq);
  return bandLevels(freq.subarray(0, 256), n); // lower half: where the band's energy is
}
