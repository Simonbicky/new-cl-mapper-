import { useEffect, useRef, useState } from "react";
import { addMedia, deleteMedia, listMedia, mediaUrl, MediaTooBig, type MediaInfo } from "../store/db";

export function useLibrary() {
  const [items, setItems] = useState<MediaInfo[]>([]);
  const refresh = () => listMedia().then(setItems);
  useEffect(() => { refresh(); }, []);
  return { items, refresh };
}

function Thumb({ m }: { m: MediaInfo }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { mediaUrl(m.id).then(setUrl); }, [m.id]);
  if (!url) return <div className="thumb-img" />;
  return m.kind === "video"
    ? <video className="thumb-img" src={url + "#t=0.5"} muted playsInline preload="metadata" />
    : <img className="thumb-img" src={url} alt="" />;
}

export function MediaPicker({ value, onPick, accept = "image/*,video/*", toast }: {
  value?: string; onPick: (id: string | undefined) => void; accept?: string; toast: (msg: string) => void;
}) {
  const { items, refresh } = useLibrary();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    let last: string | undefined;
    for (const f of Array.from(files)) {
      try { last = (await addMedia(f)).id; }
      catch (e) {
        toast(e instanceof MediaTooBig ? `${f.name} is too big (max 100 MB). Try a shorter or lower-quality clip.`
          : `Couldn't save ${f.name} — the phone may be out of storage.`);
      }
    }
    setBusy(false);
    await refresh();
    if (last) onPick(last);
  };

  const shown = items.filter((m) => accept.includes(m.kind));
  return (
    <div className="media">
      <div className="media-grid">
        <button className="thumb add" onClick={() => input.current?.click()} disabled={busy}>
          <span>{busy ? "Saving…" : "＋ Upload"}</span>
        </button>
        {value && <button className="thumb none" onClick={() => onPick(undefined)}><span>None</span></button>}
        {shown.map((m) => (
          <div key={m.id} className={`thumb ${m.id === value ? "on" : ""}`} onClick={() => onPick(m.id)}>
            <Thumb m={m} />
            <span className="thumb-name">{m.kind === "video" ? "▶ " : ""}{m.name}</span>
            <button className="thumb-del" aria-label={`Delete ${m.name}`}
              onClick={async (e) => { e.stopPropagation(); if (confirm(`Delete ${m.name} from the library?`)) { await deleteMedia(m.id); if (m.id === value) onPick(undefined); refresh(); } }}>×</button>
          </div>
        ))}
      </div>
      <input ref={input} type="file" accept={accept} multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
    </div>
  );
}

/** A <video> or <img> for a library item; videos follow the iPhone autoplay rules. */
export function MediaView({ id, fit = "fit", style, className }: { id?: string; fit?: "fit" | "fill" | "stretch"; style?: React.CSSProperties; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [kind, setKind] = useState<"video" | "image">("image");
  useEffect(() => {
    setUrl(null);
    if (!id) return;
    mediaUrl(id).then(setUrl);
    listMedia().then((l) => setKind(l.find((m) => m.id === id)?.kind ?? "image"));
  }, [id]);
  if (!url) return null;
  const objectFit = fit === "fit" ? "contain" : fit === "fill" ? "cover" : "fill";
  const s = { width: "100%", height: "100%", objectFit, display: "block", ...style } as React.CSSProperties;
  return kind === "video"
    ? <video className={className} src={url} style={s} muted playsInline loop autoPlay />
    : <img className={className} src={url} style={s} alt="" draggable={false} />;
}
