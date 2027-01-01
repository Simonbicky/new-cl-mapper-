// Reading MIDI: what a message is, and what it should do.
import type { MidiBind, MidiDo, Session } from "../store/session";
import { cuesIn } from "./cues";
import { pagesOf } from "./pages";
import { PADS } from "./pads";

export type MidiMsg = { type: "note" | "pc" | "cc"; ch: number; num: number; value: number };
/** Note on, program change or control change. Note offs, clock and the rest are ignored. Channels count from 1. */
export function readMidi(d: ArrayLike<number>): MidiMsg | null {
  const kind = d[0] & 0xf0, ch = (d[0] & 0x0f) + 1;
  if (kind === 0x90 && d[2] > 0) return { type: "note", ch, num: d[1], value: d[2] };
  if (kind === 0xc0) return { type: "pc", ch, num: d[1], value: 127 };
  if (kind === 0xb0 && d[1] < 120) return { type: "cc", ch, num: d[1], value: d[2] }; // 120 and up are "all notes off" and the like
  return null;
}
const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
/** Programs are shown from 1, as most gear does. */
export const midiName = (m: { type: MidiMsg["type"]; ch: number; num: number }) =>
  `${m.type === "pc" ? `Program ${m.num + 1}` : m.type === "cc" ? `Control ${m.num}` : `Note ${NOTES[m.num % 12]}${Math.floor(m.num / 12) - 1} (${m.num})`}, channel ${m.ch}`;

/** Lets one press through once: a knob being turned, or the same message arriving by two routes, must not fire twice. */
export function midiGate() {
  const last = new Map<string, { at: number; value: number }>();
  return (m: MidiMsg, t: number): boolean => {
    const k = `${m.type}:${m.ch}:${m.num}`, was = last.get(k);
    last.set(k, { at: t, value: m.value });
    if (m.type === "cc") return m.value >= 64 && (!was || was.value < 64 || t - was.at > 300);
    return !was || t - was.at > 60;
  };
}
const same = (b: MidiBind, m: MidiMsg) => b.type === m.type && b.ch === m.ch && b.num === m.num;
export const sameDo = (a: MidiDo, b: MidiDo) => a.act === b.act && ("id" in a ? a.id : "") === ("id" in b ? b.id : "");
/** What a message does in this show: something it was taught, or program 5 plays cue 5 (or scene 5). */
export function midiDo(s: Session, m: MidiMsg): MidiDo | null {
  const taught = s.midi?.find((b) => same(b, m));
  if (taught) return taught.do;
  if (m.type === "pc" && s.midiPrograms === "scene") { const p = pagesOf(s)[m.num]; return p ? { act: "scene", id: p.id ?? "" } : null; }
  if (m.type === "pc" && s.midiPrograms !== false) { const c = cuesIn(s)[m.num]; return c ? { act: "cue", id: c.id } : null; }
  return null;
}
/** Teach: this message now does this, and only this. */
export function teach(list: MidiBind[] | undefined, m: MidiMsg, d: MidiDo): MidiBind[] {
  return [...(list ?? []).filter((b) => !same(b, m) && !sameDo(b.do, d)), { type: m.type, ch: m.ch, num: m.num, do: d }];
}
/** Where a cue is now: in the list being played first, then the cue list, then any scene. Cues can be moved or renamed after being taught. */
export function findCue(s: Session, id: string): { idx: number; playing: string | null } | null {
  const lists: [string | null, { id: string }[]][] = [[s.playing ?? null, cuesIn(s)], [null, s.cues ?? []], ...(s.scenes ?? []).map((x): [string, { id: string }[]] => [x.id, x.cues])];
  for (const [playing, cues] of lists) { const idx = cues.findIndex((c) => c.id === id); if (idx >= 0) return { idx, playing }; }
  return null;
}
export function doName(s: Session, d: MidiDo): string {
  if (d.act === "cue") { const f = findCue(s, d.id), c = f && (f.playing ? s.scenes?.find((x) => x.id === f.playing)?.cues : s.cues)?.[f.idx]; return c ? `Cue ${f!.idx + 1}, ${c.name}` : "A cue that's been deleted"; }
  if (d.act === "scene") { const p = pagesOf(s).find((x) => (x.id ?? "") === d.id); return p ? `${p.song ? "♪ " : ""}${p.name}` : "A scene that's been deleted"; }
  if (d.act === "pad") return `${PADS.find((p) => p.id === d.id)?.label ?? "Pad"} (hit pad)`;
  return { go: "GO", back: "Back", stop: "Stop", hold: "Hold", blackout: "Blackout on and off", solo: "Solo spotlight on and off" }[d.act];
}
