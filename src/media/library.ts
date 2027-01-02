// Clips that come with the app. Files sit in public/library and are listed in public/library/library.json:
//   [{ "file": "platform-lady.mp4", "name": "Platform lady" }]
// Everything in that folder is public on the website, so only put clips there that anyone may see.
import type { MediaInfo } from "../store/db";

const PRE = "lib:";
const VIDEO = /\.(mp4|mov|webm|m4v)$/i;
type Entry = { file: string; name: string };
/** Ordinary clips for trying things out, rather than ghosts. */
export const TEST_CLIPS = ["flower-opening.mp4", "ink-clouds.mp4"].map((f) => PRE + f);
const base = () => `${import.meta.env.BASE_URL}library/`;

/** A built-in picture to put ghosts on, rather than a ghost. */
export const isBackground = (id?: string) => isBuiltIn(id) && !VIDEO.test(id!);
export const isBuiltIn = (id?: string) => !!id?.startsWith(PRE);
/** The address of a built-in clip, or null for the person's own media. */
export function libUrl(id: string): { url: string; kind: MediaInfo["kind"] } | null {
  if (!isBuiltIn(id)) return null;
  const f = id.slice(PRE.length);
  return { url: base() + encodeURIComponent(f), kind: VIDEO.test(f) ? "video" : "image" };
}
export const toItems = (list: unknown): MediaInfo[] => (Array.isArray(list) ? list : []).filter((e): e is Entry => typeof e?.file === "string" && !e.file.includes("/"))
  .map((e) => ({ id: PRE + e.file, name: e.name || e.file, size: 0, kind: VIDEO.test(e.file) ? "video" : "image" }));

let list: Promise<MediaInfo[]> | null = null;
export const builtIns = () => (list ??= fetch(base() + "library.json").then((r) => r.json()).then(toItems).catch(() => { list = null; return []; }));
