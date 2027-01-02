// The wedding band's controls on the phone remote: looks, moments, words and the break.
import { useEffect, useRef, useState } from "react";
import { tapTempo } from "../modes/fx/effects";
import { breakLeft, clock } from "./band";
import { HitPads } from "./HitPads";
import { LookGrid, useSecond } from "./LookGrid";
import type { Away, HostMsg, RemoteCmd, RemoteState } from "./remote";

export function BandRemote({ st, ok, send, quiet, subscribe }: { subscribe: (f: (m: HostMsg) => void) => () => void; st: RemoteState; ok: boolean; send: (c: RemoteCmd) => void; /** Without the buzz. */ quiet: (c: RemoteCmd) => void }) {
  const taps = useRef<number[]>([]), [words, setWords] = useState(""), left = breakLeft({ breakEnd: st.breakEnd }); useSecond(!!st.breakEnd);
  const [media, setMedia] = useState<Away[]>([]);
  useEffect(() => { const off = subscribe((m) => { if (m.kind === "library") setMedia(m.items.filter((x) => x.kind !== "audio")); else if (m.kind === "added" && m.item) setMedia((l) => [...l, m.item!]); }); if (ok) quiet({ cmd: "library" }); return off; }, [ok, subscribe]);
  const tap = () => { const now = performance.now(); if (taps.current.length && now - taps.current.at(-1)! > 2000) taps.current = []; taps.current = [...taps.current.slice(-3), now]; send({ cmd: "tap", bpm: tapTempo(taps.current) ?? undefined }); };
  return (
    <>
      <LookGrid on={left === null ? st.look : undefined} disabled={!ok} onPick={(id) => send({ cmd: "look", id })} />
      <HitPads disabled={!ok} hit={(id, on) => (on ? send : quiet)({ cmd: "pad", id, on })} />
      <div className="band-row"><button className="btn" disabled={!ok} onClick={tap}>Tap tempo {st.bpm ?? ""}</button>
        {left !== null ? <button className="btn primary" disabled={!ok} onClick={() => send({ cmd: "break", mins: null })}>End break ({clock(left)})</button> : [15, 20, 30].map((m) => <button key={m} className="btn" disabled={!ok} onClick={() => send({ cmd: "break", mins: m })}>{m} min break</button>)}</div>
      {media.length > 0 && <><div className="grid-label">Your videos and photos</div><div className="cards">{media.map((m) => <button key={m.id} className={`card clip ${st.clip === m.id ? "open on" : ""}`} aria-pressed={st.clip === m.id} disabled={!ok} onClick={() => send({ cmd: "clip", id: m.id })}><div className="clip-pic"><img className="thumb-img" src={m.thumb} alt="" /></div><span>{m.kind === "video" ? "▶ " : ""}{m.name}</span></button>)}</div></>}
      <div className="grid-label">Words</div>
      <div className="chip-grid tiny">{st.cards?.map((c) => <button key={c.id} className={`chip ${st.card === c.id ? "on" : ""}`} aria-pressed={st.card === c.id} disabled={!ok} onClick={() => send({ cmd: "card", id: st.card === c.id ? null : c.id })}>{c.words}</button>)}</div>
      <form className="say" onSubmit={(e) => { e.preventDefault(); if (words.trim()) send({ cmd: "say", words: words.trim() }); }}><input className="name-in" aria-label="Type a message" placeholder="Happy 50th, Mary!" maxLength={120} value={words} onChange={(e) => setWords(e.target.value)} /><button className="btn primary" disabled={!ok || !words.trim()}>Show it</button></form>
    </>
  );
}
