// Soft notes for touches. Five notes that always sound well together, low to high from left to right, never loud, and off until asked for.
const SCALE = [0, 2, 4, 7, 9], LOW = 196; // G major pentatonic, from the G below middle C
/** The note for a place, 0–1 from left to right. */
export const noteAt = (x: number) => { const n = Math.round(Math.min(1, Math.max(0, x)) * 10); return { n, hz: LOW * 2 ** ((SCALE[n % 5] + 12 * Math.floor(n / 5)) / 12) }; };
export const LOUDEST = 0.14;
let ac: AudioContext | null = null, out: GainNode | null = null;
const heard = new Map<string, { n: number; at: number }>(); let presses = 0;
function ready(): boolean {
  if (!ac) { try { ac = new AudioContext(); const c = ac.createDynamicsCompressor(); c.threshold.value = -24; c.ratio.value = 12; out = ac.createGain(); out.gain.value = 0; out.connect(c).connect(ac.destination); } catch { return false; } }
  if (ac.state === "suspended") ac.resume().catch(() => {});
  return ac.state === "running";
}
/** Say a place was touched. A finger resting or moving slowly within one note doesn't repeat it. */
export function playNote(id: string, x: number, volume: number, now = performance.now()): boolean {
  if (!(volume > 0)) return false;
  const step = id.endsWith("button"); if (step && heard.has(id)) return false; // one button walks up the notes, one for each press
  const { n, hz } = noteAt(step ? (presses++ % 11) / 10 : x), was = heard.get(id); if (was && (now - was.at < 220 || (was.n === n && now - was.at < 4000))) return false;
  heard.set(id, { n, at: now }); if (heard.size > 30) heard.clear();
  if (!ready() || !ac || !out) return true;
  const t = ac.currentTime; out.gain.setTargetAtTime(LOUDEST * Math.min(1, volume), t, 0.05);
  for (const [k, v] of [[1, 1], [2, 0.18]] as const) { // comes up slowly, so there's never a click or a start
    const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.value = hz * k;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.6, t + 0.14); g.gain.setTargetAtTime(0, t + 0.2, 0.7); o.connect(g).connect(out); o.start(t); o.stop(t + 4);
  }
  return true;
}
export const noteLetGo = (id: string) => { heard.delete(id); };
