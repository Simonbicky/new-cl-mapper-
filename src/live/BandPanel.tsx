// A wedding band's night in three parts: play it, write on it, set it up.
import { useState, useSyncExternalStore } from "react";
import { MicButton, TapButton } from "../modes/fx/Panel";
import { micOn, onMic } from "../modes/fx/audio";
import { DESIGNS } from "../modes/fx/wordsFx";
import { Btn, Row, Seg, Slider } from "../shell/ui";
import type { Band, Card, Session } from "../store/session";
import { breakLeft, C1, C2, clock, fillWords } from "./band";
import { BandMedia } from "./BandMedia";
import { HitPads } from "./HitPads";
import { CardPic, LookGrid, useSecond } from "./LookGrid";
import { cardsOf, editCard, isBandShape, newCard, pickedShape, setBackdrops, upNow } from "./night";
import type { Live } from "./useLive";

export function BandPanel({ session, update, live, toast, pads = true }: { /** Off where the pads are already on screen. */ pads?: boolean; session: Session; update: (p: Partial<Session>) => void; live: Live; toast: (m: string) => void }) {
  const mine = session.frames.surfaces.filter(isBandShape).length, [tab, setTab] = useState<"play" | "text" | "set">("play"), [open, setOpen] = useState("names");
  const b: Band = session.band ?? {}, set = (p: Partial<Band>) => update({ band: { ...b, ...p } }), up = upNow(session), one = pickedShape(session), left = breakLeft(b), c1 = b.c1 ?? C1, c2 = b.c2 ?? C2;
  const mic = useSyncExternalStore(onMic, micOn), cards = cardsOf(b), card = cards.find((c) => c.id === open) ?? cards[0]; useSecond(!!b.breakEnd);
  const edit = (p: Partial<Card>) => update(editCard(session, { ...card, ...p })), shown = up.card?.id === card?.id;
  return (
    <>
      <div className="band-tabs"><Seg value={tab} onChange={setTab} options={[{ id: "play", label: "Play" }, { id: "text", label: "Text" }, { id: "set", label: "Set-up" }]} /></div>
      {tab === "play" && <>
        <LookGrid on={left === null ? up.look : undefined} onPick={live.look} />
        {pads && <HitPads hit={live.pad} />}
        <div className="band-row"><TapButton session={session} update={update} advanced={false} perform={false} toast={toast} setFocusRight={() => {}} openSheet={() => {}} /><MicButton toast={toast} /><small>{mic ? "Moving with your kick drum" : "Tap along, or turn on the mic"}</small></div>
        <div className="band-row">{left !== null ? <><Btn kind="primary" onClick={() => live.rest(null)}>End the break</Btn><small>{left ? `Back in ${clock(left)}` : "Time's up"}</small></> : <><b>Break</b>{[15, 20, 30].map((m) => <Btn key={m} onClick={() => live.rest(m)}>{m} min</Btn>)}</>}</div>
        <BandMedia one={one?.name} up={one ? (one.content?.kind === "media" && one.content.mediaId ? { id: one.content.mediaId, whole: one.content.fit === "fit" } : undefined) : left === null ? up.clip : undefined} backdrops={mine} onAll={() => update({ frames: { ...session.frames, sel: undefined, selCorner: undefined, selCell: undefined, selMask: undefined } })} onPick={live.clip} toast={toast} />
      </>}
      {tab === "text" && <>
        <div className="cards">{cards.map((c) => <button key={c.id} className={`card ${c.id === card.id ? "open" : ""} ${up.card?.id === c.id ? "on" : ""}`} aria-pressed={c.id === card.id} onClick={() => setOpen(c.id)}><CardPic card={c} c1={c1} c2={c2} /><span>{up.card?.id === c.id ? "● On the wall" : fillWords(c.words).split("\n")[0].slice(0, 22) || "Empty"}</span></button>)}
          <button className="card add" onClick={() => { const c = newCard(); update(editCard(session, c)); setOpen(c.id); }}><b>＋</b><span>New</span></button></div>
        <div className="btns card-go"><Btn kind={shown ? undefined : "primary"} onClick={() => live.card(shown ? null : card)}>{shown ? "Take it down" : "Put it on the wall"}</Btn>{cards.length > 1 && <Btn kind="danger" onClick={() => { if (shown) live.card(null); set({ cards: cards.filter((c) => c.id !== card.id) }); }}>Delete</Btn>}</div>
        <textarea className="words-in" aria-label="Words" rows={3} value={card.words} placeholder="Type anything" onChange={(e) => edit({ words: e.target.value.slice(0, 240) })} />
        <div className="chip-grid tiny">{[["{names}", "＋ Names"], ["{date}", "＋ Date"], ["{countdown}", "＋ Break clock"]].map(([w, l]) => <button key={w} className="chip" onClick={() => edit({ words: `${card.words}${card.words && !card.words.endsWith("\n") ? "\n" : ""}${w}` })}>{l}</button>)}</div>
        <p className="note">The first line is the big one. Lines under it come out smaller. Changes show on the wall as you type.</p>
        <div className="designs">{DESIGNS.map((d) => <button key={d.id} className={card.design === d.id ? "on" : ""} aria-pressed={card.design === d.id} onClick={() => edit({ design: d.id })}><CardPic card={{ ...card, words: fillWords(card.words).split("\n")[0].slice(0, 16) || "Abc", design: d.id, size: 1 }} c1={c1} c2={c2} w={120} h={56} /><span>{d.label}</span></button>)}</div>
        <Row label="Colour"><Seg value={card.colour} onChange={(colour) => edit({ colour })} options={[{ id: "design", label: "Design's" }, { id: "theirs", label: "Theirs" }, { id: "white", label: "White" }]} /></Row>
        <Slider label="Size" value={card.size} min={0.4} max={1.5} step={0.05} onChange={(size) => edit({ size })} format={(v) => `${Math.round(v * 100)}%`} />
        <Row label="Movement"><Seg value={card.move} onChange={(move) => edit({ move })} options={[{ id: "still", label: "Still" }, { id: "beat", label: "On the beat" }, { id: "scroll", label: "Scroll" }]} /></Row>
        <Row label="Height"><Seg value={card.high} onChange={(high) => edit({ high })} options={[{ id: "top", label: "Top" }, { id: "mid", label: "Middle" }, { id: "low", label: "Bottom" }]} /></Row>
        {mine > 1 && <Row label="Where"><Seg value={card.where} onChange={(where) => edit({ where })} options={[{ id: "auto", label: "Auto" }, { id: "all", label: "Across" }, { id: "middle", label: "Middle" }, { id: "each", label: "Each" }]} /></Row>}
      </>}
      {tab === "set" && <>
        <div className="grid-label">How many white backdrops?</div>
        <div className="how-many">{[1, 2, 3].map((n) => <button key={n} className={mine === n ? "on" : ""} aria-pressed={mine === n} onClick={() => { update(setBackdrops(session, n)); toast(n > 1 ? `${n} backdrops ready. Drag their corners onto the real ones.` : "Backdrop ready. Drag its corners onto the real one."); }}><span>{Array.from({ length: n }, (_, i) => <i key={i} />)}</span>{n}</button>)}</div>
        <p className="note">Tap one on the picture, then drag its corners onto the cloth. Every look runs across all of them as one big picture.</p>
        <Row label="First name"><input className="name-in" aria-label="First name" placeholder="Aoife" value={b.a ?? ""} onChange={(e) => set({ a: e.target.value })} /></Row>
        <Row label="Second name"><input className="name-in" aria-label="Second name" placeholder="Seán" value={b.b ?? ""} onChange={(e) => set({ b: e.target.value })} /></Row>
        <Row label="Date"><input className="name-in" aria-label="Date" placeholder="14 February 2027" value={b.date ?? ""} onChange={(e) => set({ date: e.target.value })} /></Row>
        <Row label="Their colours">{([["c1", c1], ["c2", c2]] as const).map(([k, v], i) => <label key={k} className="swatch" style={{ background: v }}><input type="color" aria-label={`Colour ${i + 1}`} value={v} onChange={(e) => set({ [k]: e.target.value })} /></label>)}</Row>
        <p className="note">Their colours go into every look except Rock and Trad. Strong colours show up best on white cloth.</p>
      </>}
    </>
  );
}
