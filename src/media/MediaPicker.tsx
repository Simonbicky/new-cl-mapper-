import { useEffect, useRef, useState } from "react";
import { addMedia, deleteMedia, listMedia, mediaInfo, mediaUrl, MediaTooBig, type MediaInfo } from "../store/db";
import { LIVE_ID, live, onLive, setLiveSettings } from "./live";
import { LiveView } from "./LiveView";
import { makePhotoGhost } from "./photoGhost";
import { Row, Seg, Toggle } from "../shell/ui";
import { useReducer } from "react";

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
  const photo = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [making, setMaking] = useState<{ f: number; label: string } | null>(null);

  const photoGhost = async (file?: File) => {
    if (!file) return;
    setMaking({ f: 0, label: "Starting…" });
    try {
      const clip = await makePhotoGhost(file, live.settings.look, (f, label) => setMaking({ f, label }));
      const m = await addMedia(clip);
      await refresh();
      onPick(m.id);
      toast("Ghost saved to your library");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't make the ghost — try another photo.");
    } finally { setMaking(null); }
  };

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
        {accept.includes("video") && (
          <button className="thumb live" onClick={() => photo.current?.click()} disabled={!!making}>
            <span>📸 Photo<br />→ ghost</span>
          </button>
        )}
        {accept.includes("video") && (
          <button className={`thumb live ${value === LIVE_ID ? "on" : ""}`} onClick={() => onPick(LIVE_ID)}>
            <span><span className="live-dot" />Live<br />camera</span>
          </button>
        )}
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
      {value === LIVE_ID && <LiveSettingsPanel />}
      <input ref={photo} type="file" accept="image/*" hidden onChange={(e) => { photoGhost(e.target.files?.[0]); e.target.value = ""; }} />
      {making && (
        <div className="making" role="status">
          <div className="making-card">
            <b>{making.label}</b>
            <div className="bar"><span style={{ width: `${Math.round(making.f * 100)}%` }} /></div>
            <small>Keep the app open — it records an 8-second ghost clip on the phone.</small>
          </div>
        </div>
      )}
      <input ref={input} type="file" accept={accept} multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
    </div>
  );
}

/** A <video> or <img> for a library item; videos follow the iPhone autoplay rules. */
export function MediaView(p: { id?: string; fit?: "fit" | "fill" | "stretch"; style?: React.CSSProperties; className?: string }) {
  return p.id === LIVE_ID ? <LiveView fit={p.fit} style={p.style} className={p.className} /> : <FileView {...p} />;
}

function FileView({ id, fit = "fit", style, className }: { id?: string; fit?: "fit" | "fill" | "stretch"; style?: React.CSSProperties; className?: string }) {
  const [m, setM] = useState<{ url: string; kind: "video" | "image" } | null>(null);
  useEffect(() => {
    let on = true;
    setM(null);
    if (id) mediaInfo(id).then((x) => on && setM(x)); // kind and link together: no flash of a video as a picture
    return () => { on = false; };
  }, [id]);
  if (!m) return null;
  const objectFit = fit === "fit" ? "contain" : fit === "fill" ? "cover" : "fill";
  const s = { width: "100%", height: "100%", objectFit, display: "block", ...style } as React.CSSProperties;
  return m.kind === "video"
    ? <video className={className} src={m.url} style={s} muted playsInline loop autoPlay />
    : <img className={className} src={m.url} style={s} alt="" draggable={false} />;
}

function LiveSettingsPanel() {
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  useEffect(() => onLive(rerender), []);
  const s = live.settings;
  return (
    <div className="live-settings">
      <p className="note">Live ghost: the camera cuts out whoever is in front of it and turns them into a ghost on black. A plain wall behind them works best.</p>
      <Row label="Camera" tip="Front is the selfie camera; Back is the main camera."><Seg value={s.facing} onChange={(v) => setLiveSettings({ facing: v })} options={[{ id: "user", label: "Front" }, { id: "environment", label: "Back" }]} /></Row>
      <Row label="Look" tip="Colour style of the ghost."><Seg value={s.look} onChange={(v) => setLiveSettings({ look: v })} options={[{ id: "cold", label: "Cold" }, { id: "sepia", label: "1920s sepia" }, { id: "natural", label: "Natural" }]} /></Row>
      <Toggle tip="Zooms in on the person and follows them, so they fill the frame." label="Auto-frame the person" value={s.autoFrame} onChange={(v) => setLiveSettings({ autoFrame: v })} />
      <Toggle label="Mirror" tip="Flips left-right like a mirror — feels natural when people watch themselves." value={s.mirror} onChange={(v) => setLiveSettings({ mirror: v })} />
      {live.status === "error" && <p className="warn">{live.message}</p>}
    </div>
  );
}
