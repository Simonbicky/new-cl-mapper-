import type { Sensory } from "../store/session";
import { ROOMS, type RoomId } from "./sensory";
/** Scenes as pictures of themselves, with their names. */
export function RoomGrid({ rooms = ROOMS, s, onPick, disabled }: { rooms?: typeof ROOMS; s: Sensory; onPick: (id: RoomId) => void; disabled?: boolean }) {
  return <div className="room-grid">{rooms.map((r) => { const on = !!s.on && s.room === r.id && !s.quiet; return <button key={r.id} className={`room ${on ? "on" : ""}`} aria-pressed={on} disabled={disabled} onClick={() => onPick(r.id)}><img src={`${import.meta.env.BASE_URL}sensory/${r.id}.jpg`} alt="" draggable={false} loading="lazy" /><span>{r.label}</span></button>; })}</div>;
}
