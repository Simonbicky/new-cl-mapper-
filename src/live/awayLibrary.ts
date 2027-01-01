// The show device's side of the library a phone remote sees.
import { readable } from "../media/readable";
import { addMedia, getMedia, listMedia, type MediaInfo } from "../store/db";
import type { Away, HostMsg, RemoteCmd } from "./remote";

const made = new Map<string, string>();
/** A small still of a photo, or of a moment into a video. */
async function still(m: MediaInfo): Promise<string> {
  const had = made.get(m.id);
  if (had !== undefined) return had;
  const blob = (await getMedia(m.id))?.blob;
  if (!blob) return "";
  const url = URL.createObjectURL(blob);
  let el: HTMLImageElement | HTMLVideoElement | null = null;
  try {
    el = await new Promise<HTMLImageElement | HTMLVideoElement>((ok, bad) => {
      const slow = setTimeout(() => bad(new Error("slow")), 4000), yes = (x: HTMLImageElement | HTMLVideoElement) => { clearTimeout(slow); ok(x); };
      if (m.kind === "image") { const i = new Image(); i.onload = () => yes(i); i.onerror = bad; i.src = url; }
      else { const v = Object.assign(document.createElement("video"), { muted: true, playsInline: true, preload: "auto" }); v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 2); }; v.onseeked = () => yes(v); v.onerror = bad; v.src = url; }
    });
    const w = el instanceof HTMLVideoElement ? el.videoWidth : el.naturalWidth, h = el instanceof HTMLVideoElement ? el.videoHeight : el.naturalHeight, k = Math.min(1, 320 / Math.max(w, h));
    const c = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) });
    c.getContext("2d")!.drawImage(el, 0, 0, c.width, c.height);
    made.set(m.id, c.toDataURL("image/jpeg", 0.6));
  } catch { made.set(m.id, ""); }
  finally { if (el instanceof HTMLVideoElement) { el.removeAttribute("src"); el.load(); } URL.revokeObjectURL(url); }
  return made.get(m.id)!;
}
const item = async (m: MediaInfo): Promise<Away> => ({ id: m.id, name: m.name, kind: m.kind, ghost: m.ghost, thumb: await still(m) });

export async function awayLibrary(): Promise<Away[]> {
  const out: Away[] = [];
  for (const m of await listMedia()) out.push(await item(m)); // one at a time: a phone can't open dozens of videos at once
  return out;
}
export async function addFromRemote(c: Extract<RemoteCmd, { cmd: "add" }>): Promise<HostMsg> {
  try { return { kind: "added", req: c.req, item: await item(await addMedia(await readable(new File([c.data], c.name, { type: c.type })), c.ghost)) }; }
  catch (e) { return { kind: "added", req: c.req, error: e instanceof Error && e.message ? e.message : "The show device couldn't save that file." }; }
}
