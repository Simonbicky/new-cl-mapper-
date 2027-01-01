// Plays a scene's song timeline: with sound from here, or silently alongside Stage Traxx when MIDI starts it.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { mediaInfo } from "../store/db";
import type { Session } from "../store/session";
import { pagesOf, type PageId } from "./pages";
import { blocks, dueAt } from "./song";

export type SongState = { page: PageId; playing: boolean; silent: boolean } | null;
type Fire = (idx: number, page: PageId, cut: boolean) => void;

/** A steady tick that keeps going when this window is covered by the projector's: pages get slowed down there, workers don't. */
function ticker(f: () => void) {
  try {
    const url = URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 25)"], { type: "text/javascript" })), w = new Worker(url);
    w.onmessage = f; return () => { w.terminate(); URL.revokeObjectURL(url); };
  } catch { const t = setInterval(f, 25); return () => clearInterval(t); }
}

export function useSong(cur: { current: Session | null }, fire: { current: Fire }) {
  const [state, setState] = useState<SongState>(null);
  const [rec, setRec] = useState(false);
  const run = useRef<{ page: PageId; silent: boolean; playing: boolean; at: number; since: number; fired?: string } | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const show = () => setState(run.current && { page: run.current.page, playing: run.current.playing, silent: run.current.silent });
  const pageOf = (id: PageId) => cur.current && pagesOf(cur.current).find((p) => p.id === id);
  const pos = useCallback(() => {
    const r = run.current; if (!r) return 0;
    if (!r.silent && audio.current && r.playing && !audio.current.paused) return audio.current.currentTime;
    return r.playing && r.silent ? r.at + (performance.now() - r.since) / 1000 : r.at;
  }, []);
  const check = useCallback(() => {
    const r = run.current, p = r && pageOf(r.page); if (!r || !p?.song) return;
    const t = pos(); if (r.playing) r.at = r.silent ? r.at : t;
    const due = dueAt(blocks(p), t + (r.silent ? p.song.early ?? 0 : 0));
    if (due && due.block.mark.id !== r.fired) { r.fired = due.block.mark.id; fire.current(due.block.idx, r.page, due.cut); }
    if (r.playing && t >= p.song.dur) end();
  }, []);
  /** Stop the song and leave the look that's on. */
  const end = useCallback(() => { audio.current?.pause(); run.current = null; setRec(false); show(); }, []);
  const play = useCallback(async (page: PageId, o: { silent?: boolean; from?: number } = {}) => {
    const song = pageOf(page)?.song; if (!song) return;
    const silent = o.silent || !song.mediaId, was = run.current?.page === page ? pos() : 0, from = o.from ?? (was >= song.dur - 0.05 ? 0 : was), fired = o.from === undefined && run.current?.page === page ? run.current.fired : undefined;
    audio.current?.pause();
    const r = (run.current = { page, silent, playing: true, at: from, since: performance.now(), fired });
    show();
    if (!silent) {
      const a = (audio.current ??= new Audio()), url = (await mediaInfo(song.mediaId!))?.url;
      if (run.current !== r) return;
      if (!url) { r.silent = true; r.since = performance.now(); show(); return "missing" as const; }
      if (a.src !== url) a.src = url;
      a.currentTime = from;
      try { await a.play(); } catch { if (run.current === r) { r.silent = true; r.since = performance.now(); show(); } return "blocked" as const; }
    }
    check();
  }, []);
  const pause = useCallback(() => { const r = run.current; if (!r?.playing) return; r.at = pos(); r.playing = false; audio.current?.pause(); show(); }, []);
  /** Jump to a time. Paused, it shows the look from that point in the song. */
  const seek = useCallback((page: PageId, t: number) => {
    const r = run.current;
    if (!r || r.page !== page) { audio.current?.pause(); run.current = { page, silent: false, playing: false, at: t, since: 0 }; }
    else { r.at = t; r.since = performance.now(); if (!r.silent && audio.current && r.playing) audio.current.currentTime = t; }
    show(); check();
  }, []);
  /** Something was just placed at this moment and is already on. */
  const placed = (id: string) => { if (run.current) run.current.fired = id; };
  useEffect(() => { if (state?.playing) return ticker(check); }, [state?.playing]);
  useEffect(() => end, [cur.current?.id]);
  return useMemo(() => ({ state, rec, setRec, pos, play, pause, seek, end, placed, running: (page?: PageId) => !!run.current?.playing && (page === undefined || run.current.page === page), loaded: () => !!run.current }), [state, rec]);
}
export type SongPlayer = ReturnType<typeof useSong>;
