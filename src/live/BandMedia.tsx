// The band's own videos and photos, one tap from the wall.
import { useRef, useState } from "react";
import { saveFiles, Thumb, useLibrary } from "../media/MediaPicker";
import { isBuiltIn } from "../media/library";
import { LoopToggle } from "../media/useLoops";
import { Row, Seg } from "../shell/ui";
import type { Clip } from "./night";

export function BandMedia({ up, backdrops, onPick, toast }: { up?: Clip; backdrops: number; onPick: (c: Clip) => void; toast: (m: string) => void }) {
  const { items, refresh } = useLibrary(), input = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false);
  const own = items.filter((m) => !isBuiltIn(m.id) && m.kind !== "audio"), on = own.find((m) => m.id === up?.id);
  const add = async (files: FileList | null) => { if (!files?.length) return; setBusy(true); const last = await saveFiles(files, toast); setBusy(false); await refresh(); if (last) onPick({ id: last }); };
  return <div className="band-media">
    <div className="grid-label">Your videos and photos</div>
    <div className="cards"><button className="card add" disabled={busy} onClick={() => input.current?.click()}><b>＋</b><span>{busy ? "Saving…" : "Add"}</span></button>
      {own.map((m) => <button key={m.id} className={`card clip ${up?.id === m.id ? "open on" : ""}`} aria-pressed={up?.id === m.id} onClick={() => onPick({ id: m.id })}><div className="clip-pic"><Thumb m={m} /></div><span>{m.kind === "video" ? "▶ " : ""}{m.name}</span></button>)}</div>
    {up && <>
      <Row label="Shape"><Seg value={up.whole ? "whole" : "fill"} onChange={(v) => onPick({ ...up, whole: v === "whole" })} options={[{ id: "fill", label: "Fill the cloth" }, { id: "whole", label: "Show all of it" }]} /></Row>
      {backdrops > 1 && <Row label="Where"><Seg value={up.each ? "each" : "all"} onChange={(v) => onPick({ ...up, each: v === "each" })} options={[{ id: "all", label: "Across them all" }, { id: "each", label: "On each one" }]} /></Row>}
      {on?.kind === "video" && <LoopToggle id={on.id} />}
    </>}
    <p className="note">Videos play without sound. Up to 100 MB each, kept on this device.</p>
    <input ref={input} type="file" accept="video/*,image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
  </div>;
}
