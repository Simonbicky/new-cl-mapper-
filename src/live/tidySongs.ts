// Songs taken off a timeline have no list to delete them from, so their files go when the app next opens.
// They stay until then so that Undo can bring one back.
import { deleteMedia, listMedia, listSessions } from "../store/db";
import { mediaIdsIn } from "../store/exchange";
import type { Session } from "../store/session";

export const unusedSongs = (songs: string[], shows: Session[]): string[] => { const all = new Set(songs), used = new Set(shows.flatMap((s) => mediaIdsIn(s, all))); return songs.filter((id) => !used.has(id)); };
export async function tidySongs(open: Session) {
  try {
    const songs = (await listMedia()).filter((m) => m.kind === "audio").map((m) => m.id);
    if (songs.length) for (const id of unusedSongs(songs, [open, ...(await listSessions())])) await deleteMedia(id);
  } catch { /* storage is busy or blocked: try again next time */ }
}
