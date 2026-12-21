// Export a show as one file (with its videos and photos inside) and import it on another device.
import { getMedia, listMedia, putMedia, type Media } from "./db";
import { uid, type Session } from "./session";

export const FORMAT = "tree-frames-show";
type Packed = { format: typeof FORMAT; version: 1; exported: string; session: Session; media: { id: string; name: string; kind: Media["kind"]; type: string; data: string }[] };

/** Every library id a show uses, wherever it's stored (shapes, windows, effects, ghost, scene…). */
export function mediaIdsIn(session: Session, library: Set<string>): string[] {
  const found = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === "string") { if (library.has(v)) found.add(v); }
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(session);
  return [...found];
}

const toB64 = (b: Blob) => new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = () => bad(r.error); r.readAsDataURL(b); });
const fromB64 = (s: string, type: string) => { const bin = atob(s), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type }); };

export async function exportShow(session: Session): Promise<{ blob: Blob; bytes: number; files: number }> {
  const lib = new Set((await listMedia()).map((m) => m.id));
  const media: Packed["media"] = [];
  let bytes = 0;
  for (const id of mediaIdsIn(session, lib)) {
    const m = await getMedia(id);
    if (!m) continue;
    bytes += m.size;
    media.push({ id, name: m.name, kind: m.kind, type: m.blob.type, data: await toB64(m.blob) });
  }
  const packed: Packed = { format: FORMAT, version: 1, exported: new Date().toISOString(), session, media };
  return { blob: new Blob([JSON.stringify(packed)], { type: "application/json" }), bytes, files: media.length };
}

/** Reads an exported show, adds its media to this device's library, and returns the show (as a new copy). */
export async function importShow(text: string): Promise<{ session: Session; added: number }> {
  let p: Packed;
  try { p = JSON.parse(text); } catch { throw new Error("That file isn't a Tree Frames show."); }
  if (p?.format !== FORMAT || !p.session) throw new Error("That file isn't a Tree Frames show.");
  const have = new Set((await listMedia()).map((m) => m.id));
  let added = 0;
  for (const m of p.media ?? []) {
    if (have.has(m.id)) continue;
    const blob = fromB64(m.data, m.type);
    await putMedia({ id: m.id, name: m.name, kind: m.kind, size: blob.size, blob });
    added++;
  }
  return { session: { ...p.session, id: uid(), updated: Date.now() }, added };
}

export function download(blob: Blob, name: string) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
