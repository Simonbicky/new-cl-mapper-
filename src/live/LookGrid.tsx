import { useEffect, useRef, useState } from "react";
import { paintWords } from "../modes/fx/wordsFx";
import type { Card, LookId } from "../store/session";
import { LOOKS, MOODS, type Mood } from "./night";
import { Seg } from "../shell/ui";

export function useSecond(on: boolean) { const [, tick] = useState(0); useEffect(() => { if (!on) return; const t = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(t); }, [on]); }
/** The looks as pictures of themselves. */
export function LookGrid({ on, onPick, disabled }: { on?: LookId; onPick: (id: LookId) => void; disabled?: boolean }) {
  const now = LOOKS.find((l) => l.id === on)?.mood, [mood, setMood] = useState<Mood>(now ?? "slow"); useEffect(() => { if (now) setMood(now); }, [on]); // a look brought up from a cue or the remote shows where it is
  return <><div className="moods"><Seg value={mood} onChange={setMood} options={MOODS} /></div><div className="room-grid">{LOOKS.filter((l) => l.mood === mood).map((l) => <button key={l.id} className={`room ${on === l.id ? "on" : ""}`} aria-pressed={on === l.id} disabled={disabled} onClick={() => onPick(l.id)}><img src={`${import.meta.env.BASE_URL}band/${l.id}.jpg`} alt="" draggable={false} loading="lazy" /><span>{l.label}</span></button>)}</div></>;
}
/** A card as it will look on the wall. */
export function CardPic({ card, c1, c2, w = 168, h = 84 }: { card: Card; c1: string; c2: string; w?: number; h?: number }) {
  const ref = useRef<HTMLCanvasElement>(null), now = useRef({ card, c1, c2 }); now.current = { card, c1, c2 };
  useEffect(() => { // redrawn a few times a second, so fonts that are still loading and moving designs both show
    const c = ref.current!, g = c.getContext("2d"), from = performance.now() - 6000; if (!g) return; c.width = w * 2; c.height = h * 2;
    const draw = () => { const { card: k, c1: a, c2: b } = now.current, t = performance.now(); g.setTransform(2, 0, 0, 2, 0, 0); g.fillStyle = "#2a1c38"; g.fillRect(0, 0, w, h); paintWords(g, { x: 0, y: 0, w, h }, { ...k, high: "mid", size: Math.min(1, k.size), move: k.move === "scroll" ? "still" : k.move }, t / 500, (t - from) / 1000, Math.exp(-((t % 500) / 500) * 2.5), a, b, false); };
    draw(); const t = setInterval(draw, 140); return () => clearInterval(t);
  }, [w, h]);
  return <canvas ref={ref} className="card-pic" aria-hidden />;
}
