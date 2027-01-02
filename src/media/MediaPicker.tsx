import { useEffect, useRef, useState } from "react";
import { addMedia, deleteMedia, isAway, listMedia, mediaInfo, mediaUrl, onAway, onLibrary, MAX_MEDIA_MB, MediaTooBig, setGhost, type MediaInfo } from "../store/db";
import { TEST_CLIPS, builtIns, isBackground, isBuiltIn } from "./library";
import { CantOpen, readable } from "./readable";
import { trackVideo } from "./loop";
import { LoopToggle } from "./useLoops";
import { LIVE_ID, live, onLive, setLiveSettings } from "./live";
import { LiveView } from "./LiveView";
import { makePhotoGhost } from "./photoGhost";
import { blackBackground, type BgOptions } from "./blackBackground";
import { Slider } from "../shell/ui";
import { Row, Seg, Toggle } from "../shell/ui";
import { useReducer } from "react";

export function useLibrary() {
  const [items, setItems] = useState<MediaInfo[]>([]);
  const [loaded, setLoaded] = useState(false);
  const refresh = () => Promise.all([builtIns(), listMedia().catch(() => [])]).then(([a, b]) => { setItems([...a, ...b]); setLoaded(true); });
  useEffect(() => { refresh(); const a = onAway(refresh), b = onLibrary(refresh); return () => { a(); b(); }; }, []);
  return { items, loaded, refresh };
}

/** Put files in the library, saying why if one can't be saved. Gives back the last one. */
export async function saveFiles(files: ArrayLike<File>, toast: (m: string) => void, ghost = false): Promise<string | undefined> {
  let last: string | undefined;
  for (const f of Array.from(files)) {
    try { last = (await addMedia(await readable(f), ghost)).id; }
    catch (e) {
      toast(e instanceof MediaTooBig ? `${f.name} is too big (max ${MAX_MEDIA_MB} MB). Try a shorter or lower-quality clip.`
        : e instanceof CantOpen ? e.message
        : (e as Error)?.name === "QuotaExceededError" ? `Couldn't save ${f.name}. This device is out of storage.`
        : `Couldn't save ${f.name}. If this is a private window, open the app in a normal one.`);
    }
  }
  return last;
}

export function Thumb({ m }: { m: MediaInfo }) {
  const [url, setUrl] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => { mediaUrl(m.id).then(setUrl); }, [m.id]);
  if (!url) return <div className="thumb-img" />;
  if (bad) return <div className="thumb-img thumb-bad">Can't open<br />here</div>;
  return m.kind === "video" && !(isAway() && !isBuiltIn(m.id))
    ? <video className="thumb-img" src={url + "#t=0.5"} muted playsInline preload="metadata" onError={() => setBad(true)} />
    : <img className="thumb-img" src={url} alt="" onError={() => setBad(true)} />;
}

export function MediaPicker({ value, onPick, accept = "image/*,video/*", ghostsOnly, backdrop, toast, hold }: {
  /** For the picture behind the shapes: no ghost maker, and the camera has its own button there. */ backdrop?: boolean;
  /** Called when a file starts saving: gives back what to do with it after, so a slow one still goes where it was meant to. */ hold?: () => (id: string) => void;
  /** Leave out the built-in backgrounds. */ ghostsOnly?: boolean;
  value?: string; onPick: (id: string | undefined) => void; accept?: string; toast: (msg: string) => void;
}) {
  const { items, loaded, refresh } = useLibrary();
  const input = useRef<HTMLInputElement>(null);
  const photo = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [making, setMaking] = useState<{ f: number; label: string } | null>(null);

  const latest = useRef(onPick); latest.current = onPick;
  const begin = () => hold?.() ?? ((id: string) => latest.current(id)); // never the old onPick: it would undo changes made meanwhile

  const photoGhost = async (file?: File) => {
    if (!file) return;
    const put = begin();
    setMaking({ f: 0, label: "Starting…" });
    try {
      const clip = await makePhotoGhost(await readable(file), live.settings.look, (f, label) => setMaking({ f, label }));
      const m = await addMedia(clip, true);
      await refresh();
      put(m.id);
      toast("Saved to your Ghosts");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't make the ghost — try another photo.");
    } finally { setMaking(null); }
  };

  const [bg, setBg] = useState<BgOptions | null>(null);
  const cleanBg = async () => {
    if (!value || value === LIVE_ID || !bg) return;
    const o = bg, put = begin(); setBg(null);
    setMaking({ f: 0, label: o.method === "person" ? "Cutting out the person…" : "Blacking out the background…" });
    try {
      const file = await blackBackground(value, o, (f) => setMaking({ f, label: o.method === "person" ? "Cutting out the person…" : "Blacking out the background…" }));
      const m = await addMedia(file);
      await refresh();
      put(m.id);
      toast("Saved as a new file — the original is kept");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't do that one — try the other method.");
    } finally { setMaking(null); }
  };
  const selected = items.find((m) => m.id === value);

  const upload = async (files: FileList | null, ghost = false) => {
    if (!files?.length) return;
    const put = begin();
    setBusy(true);
    const last = await saveFiles(files, toast, ghost);
    setBusy(false);
    await refresh();
    if (last) put(last);
  };

  const shown = items.filter((m) => accept.includes(m.kind) && !(ghostsOnly && isBackground(m.id)));
  const tests = shown.filter((m) => TEST_CLIPS.includes(m.id)), backs = shown.filter((m) => isBackground(m.id)), ghosts = shown.filter((m) => !backs.includes(m) && !tests.includes(m) && (m.ghost || isBuiltIn(m.id))), own = shown.filter((m) => !ghosts.includes(m) && !backs.includes(m) && !tests.includes(m));
  const ghostIn = useRef<HTMLInputElement>(null);
  const tile = (m: MediaInfo) => (
    <div key={m.id} className={`thumb ${m.id === value ? "on" : ""}`} onClick={() => onPick(m.id)}>
      <Thumb m={m} />
      <span className="thumb-name">{m.kind === "video" ? "▶ " : ""}{m.name}</span>
      {!isBuiltIn(m.id) && !isAway() && <button className="thumb-del" aria-label={`Delete ${m.name}`}
        onClick={async (e) => { e.stopPropagation(); if (confirm(`Delete ${m.name} from the library?`)) { await deleteMedia(m.id); if (m.id === value) onPick(undefined); refresh(); } }}>×</button>}
    </div>
  );
  return (
    <div className="media">
      {(accept.includes("video") || backs.length > 0) && <div className="grid-label">Your media</div>}
      {loaded && !isAway() && value && value !== LIVE_ID && !selected && !isBuiltIn(value) && <p className="warn">This show uses media that isn't on this device. Photos and videos stay on the device you added them to. Upload it again here, or use Shows › Export on the other device and Import on this one.</p>}
      <div className="media-grid">
        <button className="thumb add" onClick={() => input.current?.click()} disabled={busy}>
          <span>{busy ? (isAway() ? "Sending…" : "Saving…") : "＋ Upload"}</span>
        </button>
        {accept.includes("video") && !backdrop && (
          <button className="thumb live" onClick={() => photo.current?.click()} disabled={!!making}>
            <span>Photo<br />→ ghost</span>
          </button>
        )}
        {accept.includes("video") && !backdrop && (
          <button className={`thumb live ${value === LIVE_ID ? "on" : ""}`} onClick={() => onPick(LIVE_ID)}>
            <span><span className="live-dot" />Live<br />camera</span>
          </button>
        )}
        {value && <button className="thumb none" onClick={() => onPick(undefined)}><span>None</span></button>}
        {own.map(tile)}
      </div>
      {tests.length > 0 && !ghostsOnly && <><div className="grid-label">Test clips</div><div className="media-grid">{tests.map(tile)}</div></>}
      {accept.includes("video") && <>
        <div className="grid-label">Ghosts</div>
        <div className="media-grid">
          {ghosts.map(tile)}
          <button className="thumb add" onClick={() => ghostIn.current?.click()} disabled={busy}><span>＋ Add<br />ghosts</span></button>
        </div>
        {!ghosts.length && <p className="note">Your ready-to-use ghosts live here. Add your clips once (pick several together) and they're in every show on this device.</p>}
      </>}
      {backs.length > 0 && <><div className="grid-label">Backgrounds for ghosts</div><div className="media-grid">{backs.map(tile)}</div></>}
      {value === LIVE_ID && !isAway() && <LiveSettingsPanel />}
      {selected?.kind === "video" && <LoopToggle id={selected.id} />}
      {selected && !isAway() && !isBuiltIn(selected.id) && accept.includes("video") && <Toggle label="Keep in Ghosts" tip="Puts this clip on the Ghosts shelf, ready in every show on this device." value={!!selected.ghost} onChange={async (v) => { await setGhost(selected.id, v); refresh(); }} />}
      {selected && !isAway() && !isBuiltIn(selected.id) && !bg && <div className="btns"><button className="btn" onClick={() => setBg({ method: "person", strength: 0.4, transparent: false })}>Black background / cut out</button></div>}
      {selected && bg && (
        <div className="bg-tool">
          <b>Black background for "{selected.name}"</b>
          <p className="note">Black is invisible on a projection and in a ghost pane, so this cuts the subject out. Makes a new copy; the original is kept.</p>
          <Row label="How" tip="Cut out people: AI finds people and blacks out everything else. Darken near-black: for clips whose background is already almost black (AI or Muse videos) — it forces it to pure black.">
            <Seg value={bg.method} onChange={(method) => setBg({ ...bg, method })} options={[{ id: "person", label: "Cut out people" }, { id: "dark", label: "Darken near-black" }]} />
          </Row>
          {bg.method === "dark" && <Slider label="Strength" tip="Higher blacks out lighter greys too. Too high starts eating into dark clothes." value={bg.strength} min={0} max={1} onChange={(strength) => setBg({ ...bg, strength })} format={(v) => `${Math.round(v * 100)}%`} />}
          {selected.kind === "image" && <Toggle label="See-through instead of black" tip="Saves a PNG with a transparent background — handy for layering. For projection, black works the same." value={bg.transparent} onChange={(transparent) => setBg({ ...bg, transparent })} />}
          {selected.kind === "video" && <p className="note">Videos are processed as they play, so it takes as long as the clip. Sound is dropped.</p>}
          <div className="btns"><button className="btn primary" onClick={cleanBg}>Make it</button><button className="btn" onClick={() => setBg(null)}>Cancel</button></div>
        </div>
      )}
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
      <input ref={ghostIn} type="file" accept="video/*,image/*" multiple hidden onChange={(e) => { upload(e.target.files, true); e.target.value = ""; }} />
      <input ref={input} type="file" accept={accept} multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
    </div>
  );
}

/** A <video> or <img> for a library item; videos follow the iPhone autoplay rules. */
export function MediaView(p: { id?: string; fit?: "fit" | "fill" | "stretch"; style?: React.CSSProperties; className?: string }) {
  return p.id === LIVE_ID ? <LiveView fit={p.fit} style={p.style} className={p.className} /> : <FileView {...p} />;
}

function FileView({ id, fit = "fit", style, className }: { id?: string; fit?: "fit" | "fill" | "stretch"; style?: React.CSSProperties; className?: string }) {
  const [m, setM] = useState<{ url: string; kind: MediaInfo["kind"] } | null>(null);
  useEffect(() => {
    let on = true;
    setM(null);
    if (id) mediaInfo(id).then((x) => on && setM(x)); // kind and link together: no flash of a video as a picture
    return () => { on = false; };
  }, [id]);
  const vid = useRef<HTMLVideoElement>(null);
  useEffect(() => (vid.current && id ? trackVideo(vid.current, id) : undefined), [m, id]);
  if (!m) return null;
  const objectFit = fit === "fit" ? "contain" : fit === "fill" ? "cover" : "fill";
  const s = { width: "100%", height: "100%", objectFit, display: "block", ...style } as React.CSSProperties;
  return m.kind === "video"
    ? <video ref={vid} className={className} src={m.url} style={s} muted playsInline autoPlay />
    : <img className={className} src={m.url} style={s} alt="" draggable={false} />;
}

export function LiveSettingsPanel() {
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
