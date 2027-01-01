import { useEffect, useState } from "react";
import { Btn, Slider } from "../shell/ui";
import { isAway, listMedia, mediaInfo } from "../store/db";
import type { ClipSet } from "../store/session";
import { clipOf, span } from "./clip";
import { isBuiltIn, libUrl } from "./library";

/** Is it a video, and how long is it? */
export function useVideoInfo(id?: string): { video: boolean; dur: number } {
  const [info, setInfo] = useState({ video: false, dur: 0 });
  useEffect(() => {
    let over = false; setInfo({ video: false, dur: 0 });
    if (!id || id === "live") return;
    (async () => {
      const kind = isBuiltIn(id) ? libUrl(id)?.kind : (await listMedia()).find((m) => m.id === id)?.kind;
      if (over || kind !== "video") return;
      setInfo({ video: true, dur: 0 });
      const m = isAway() ? null : await mediaInfo(id);
      if (over || !m) return;
      const v = Object.assign(document.createElement("video"), { muted: true, preload: "metadata" });
      v.onloadedmetadata = () => { if (!over && Number.isFinite(v.duration)) setInfo({ video: true, dur: v.duration }); v.removeAttribute("src"); v.load(); };
      v.src = m.url;
    })();
    return () => { over = true; };
  }, [id]);
  return info;
}
export const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;

export function ClipEditor({ id, clip, onChange }: { id: string; clip?: ClipSet; onChange: (c?: ClipSet) => void }) {
  const { video, dur } = useVideoInfo(id);
  if (!video) return null;
  const c = clip ?? {}, set = (p: Partial<ClipSet>) => { const n = { ...c, ...p }; for (const k of Object.keys(n) as (keyof ClipSet)[]) if (n[k] === undefined) delete n[k]; onChange(clipOf(n)); };
  const s = span(c, dur || 10), runs = s.len / (c.speed ?? 1), most = Math.max(5, Math.min(30, Math.ceil(runs)));
  return (
    <>
      <div className="grid-label">Clip</div>
      {dur > 0 ? <>
        <Slider label="Start at" tip="Skips the beginning. The shape jumps to the new first moment as you move this." value={s.a} min={0} max={dur} step={0.1} format={clock} onChange={(v) => set({ in: v < 0.05 ? undefined : Math.min(v, s.z - 0.2) })} />
        <Slider label="End at" tip="Cuts off the end. The shape plays the last second as you move this." value={s.z} min={0} max={dur} step={0.1} format={clock} onChange={(v) => set({ out: v >= dur - 0.1 ? undefined : Math.max(v, s.a + 0.2) })} />
      </> : isAway() ? <p className="note">Trim this video on the show device. Speed and Start late work from here.</p> : null}
      <Slider label="Speed" value={c.speed ?? 1} min={0.25} max={2} step={0.05} format={(v) => (v === 1 ? "Normal" : `${+v.toFixed(2)}×`)} onChange={(v) => set({ speed: Math.abs(v - 1) < 0.01 ? undefined : v })} />
      <Slider label="Start late" tip="Runs this far behind other shapes showing the same video, so they aren't in step. With Loop off, it waits this long on its first frame, then plays." value={Math.min(c.late ?? 0, most)} min={0} max={most} step={0.1} format={(v) => (v ? `${v.toFixed(1)}s` : "No")} onChange={(v) => set({ late: v || undefined })} />
      {clipOf(clip) && <>
        {dur > 0 && <p className="note">Plays {clock(s.a)} to {clock(s.z)}, which takes {runs.toFixed(1)}s. Only this shape changes.</p>}
        <div className="btns"><Btn onClick={() => onChange(undefined)}>Play the whole video as normal</Btn></div>
      </>}
    </>
  );
}
