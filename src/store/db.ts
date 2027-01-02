import type { Session } from "./session";
import { uid } from "./session";
import { libUrl } from "../media/library";
import { isVideo } from "../media/readable";

export type Media = { id: string; name: string; kind: "video" | "image" | "audio"; size: number; blob: Blob; /** Kept on the Ghosts shelf. */ ghost?: boolean };
export type MediaInfo = Omit<Media, "blob">;
/** Phones have less memory to play from. */
export const MAX_MEDIA_MB = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches ? 100 : 300;
export const MAX_MEDIA_BYTES = MAX_MEDIA_MB * 1024 * 1024;
export class MediaTooBig extends Error {}

let dbp: Promise<IDBDatabase> | null = null;
let dbh: IDBDatabase | null = null; // kept so a save on app close can start without waiting
function db(): Promise<IDBDatabase> {
  return (dbp ??= new Promise((res, rej) => {
    const r = indexedDB.open("tree-frames-demo", 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore("media", { keyPath: "id" });
      r.result.createObjectStore("sessions", { keyPath: "id" });
      r.result.createObjectStore("meta");
    };
    r.onsuccess = () => { dbh = r.result; res(r.result); };
    r.onerror = () => rej(r.error);
  }));
}

async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const t = (await db()).transaction(store, mode);
  const req = fn(t.objectStore(store));
  return new Promise((res, rej) => {
    t.oncomplete = () => res(req.result);
    t.onerror = t.onabort = () => rej(t.error ?? req.error);
  });
}

// On a phone remote the library belongs to the device running the show: names and small stills come over, files stay there.
export type AwayItem = { id: string; name: string; kind: Media["kind"]; ghost?: boolean; thumb: string };
let away: { items: Map<string, AwayItem>; add: (f: File, ghost: boolean) => Promise<AwayItem> } | null = null;
const awayListeners = new Set<() => void>();
export const isAway = () => !!away;
export const onAway = (f: () => void) => { awayListeners.add(f); return () => { awayListeners.delete(f); }; };
export function setAway(items: AwayItem[], add: (f: File, ghost: boolean) => Promise<AwayItem>) {
  away = { items: new Map(items.map((i) => [i.id, i])), add };
  urls.clear(); awayListeners.forEach((f) => f());
}

const libListeners = new Set<() => void>();
/** Something was added to the library, from wherever. */
export const onLibrary = (f: () => void) => { libListeners.add(f); return () => { libListeners.delete(f); }; };

export async function addMedia(file: File, ghost = false, kind?: Media["kind"]): Promise<Media> {
  if (away) { const i = await away.add(file, ghost); away.items.set(i.id, i); urls.delete(i.id); return { ...i, size: file.size, blob: file }; }
  if (file.size > MAX_MEDIA_BYTES) throw new MediaTooBig(`${file.name} is over ${MAX_MEDIA_BYTES / 1048576} MB`);
  const m: Media = {
    id: uid(), name: file.name.replace(/\.[^.]+$/, ""), size: file.size,
    kind: kind ?? (isVideo(file) ? "video" : "image"), blob: file, ...(ghost ? { ghost } : {}),
  };
  await tx("media", "readwrite", (s) => s.put(m)); // quota errors reject here and reach the caller
  libListeners.forEach((f) => f());
  return m;
}

export async function listMedia(): Promise<MediaInfo[]> {
  if (away) return [...away.items.values()].map((i) => ({ ...i, size: 0 }));
  const all = await tx<Media[]>("media", "readonly", (s) => s.getAll());
  return all.map(({ blob: _b, ...info }) => info);
}

// One object URL per item, shared by every view; the promise is cached so simultaneous requests don't make duplicates.
const urls = new Map<string, Promise<{ url: string; kind: Media["kind"] } | null>>();
export function mediaInfo(id: string) {
  if (!urls.has(id)) {
    const own = libUrl(id), still = away?.items.get(id);
    if (still) return Promise.resolve({ url: still.thumb, kind: "image" as const });
    if (away && !own) return Promise.resolve(null);
    urls.set(id, own ? Promise.resolve(own) : tx<Media | undefined>("media", "readonly", (s) => s.get(id)).then((m) => (m ? { url: URL.createObjectURL(m.blob), kind: m.kind } : null)));
  }
  return urls.get(id)!;
}
export const mediaUrl = async (id: string) => (await mediaInfo(id))?.url ?? null;
export async function getMedia(id: string) { return tx<Media | undefined>("media", "readonly", (s) => s.get(id)); }
export async function setGhost(id: string, ghost: boolean) { const m = await getMedia(id); if (m) await putMedia({ ...m, ghost }); }
export async function putMedia(m: Media) { await tx("media", "readwrite", (s) => s.put(m)); }
export async function deleteMedia(id: string) {
  await tx("media", "readwrite", (s) => s.delete(id));
  const u = await urls.get(id); if (u) URL.revokeObjectURL(u.url);
  urls.delete(id);
}

/** One transaction, started in the same tick when the database is open, so it survives the app closing. */
export function saveSession(s: Session): Promise<void> {
  const run = (d: IDBDatabase) => new Promise<void>((res, rej) => {
    const t = d.transaction(["sessions", "meta"], "readwrite");
    t.objectStore("sessions").put(s);
    t.objectStore("meta").put(s.id, "last");
    t.oncomplete = () => res();
    t.onerror = t.onabort = () => rej(t.error);
  });
  return dbh ? run(dbh) : db().then(run);
}
export const loadSession = (id: string) => tx<Session | undefined>("sessions", "readonly", (s) => s.get(id));
export const listSessions = () => tx<Session[]>("sessions", "readonly", (s) => s.getAll());
export const deleteSession = (id: string) => tx("sessions", "readwrite", (s) => s.delete(id));
export const lastSessionId = () => tx<string | undefined>("meta", "readonly", (s) => s.get("last"));
