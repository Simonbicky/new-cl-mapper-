import { useState, useSyncExternalStore } from "react";
import type { Effect, EffectId } from "../../store/session";
import { Pic } from "../../shell/Pic";
import { EFFECTS, LOOKS, POPULAR, RETIRED } from "./effects";

const KEY = "tf-fav-fx", subs = new Set<() => void>();
const read = (): EffectId[] => { try { const l = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(l) ? l.filter((x) => EFFECTS.some((e) => e.id === x)) : []; } catch { return []; } };
let favs: EffectId[] | null = null;
const now = () => (favs ??= read());
/** Favourites belong to this device, not to a show. */
export const useFavs = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, now);
export function toggleFav(id: EffectId) { favs = now().includes(id) ? now().filter((x) => x !== id) : [...now(), id]; try { localStorage.setItem(KEY, JSON.stringify(favs)); } catch { /* full or private: lasts until the app closes */ } subs.forEach((f) => f()); }
export function FavButton({ id }: { id: EffectId }) { const on = useFavs().includes(id); return <button className={`icon-btn fav ${on ? "on" : ""}`} aria-pressed={on} aria-label={on ? "Remove from favourites" : "Add to favourites"} onClick={() => toggleFav(id)}><Pic id="star" fill={on} /></button>; }

const Tiles = ({ ids, onPick }: { ids: EffectId[]; onPick: (id: EffectId) => void }) => <div className="room-grid fx-grid">{ids.map((id) => { const e = EFFECTS.find((x) => x.id === id)!; return <button key={id} className="room" title={e.tip} onClick={() => onPick(id)}><img src={`${import.meta.env.BASE_URL}fx/${id}.jpg`} alt="" draggable={false} loading="lazy" /><span>{e.label}</span></button>; })}</div>;

/** Choosing an effect by what it looks like: favourites, then the ones most people want, then everything. */
export function FxPicker({ onPick, onLook }: { onPick: (id: EffectId) => void; onLook: (e: Effect[]) => void }) {
  const fav = useFavs(), list = EFFECTS.filter((e) => e.id !== "media" && !RETIRED.has(e.id)), [all, setAll] = useState(false);
  return <div className="fx-library">
    {fav.length > 0 && <><div className="grid-label">Favourites</div><Tiles ids={fav} onPick={onPick} /></>}
    <div className="grid-label">Popular</div><Tiles ids={POPULAR} onPick={onPick} />
    <div className="grid-label">Ready-made mixes</div>
    <div className="chip-grid tiny">{LOOKS.map((l) => <button key={l.name} className="chip" onClick={() => onLook(l.effects())}>{l.name}</button>)}</div>
    <details className="more" open={all} onToggle={(e) => setAll(e.currentTarget.open)}><summary>All {list.length} effects</summary>
      {all && [...new Set(list.map((e) => e.group))].map((g) => <div key={g}><div className="grid-label">{g}</div><Tiles ids={list.filter((e) => e.group === g).map((e) => e.id)} onPick={onPick} /></div>)}
    </details>
  </div>;
}
