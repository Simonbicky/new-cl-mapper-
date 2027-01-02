// Drag a video or photo from the computer onto a shape.
import { useEffect, useRef, useState } from "react";
import { saveFiles } from "../media/MediaPicker";
import { isHeic, isVideo } from "../media/readable";
import { isAway } from "../store/db";
import type { Session } from "../store/session";
import type { Live } from "../live/useLive";

/** The shape under the pointer, else the picked one, else the only one there is. None: a new backdrop when the map is empty. */
export function dropTarget(s: Session, under?: string): { shape?: string; name: string } | null {
  const all = s.frames.surfaces, x = all.find((q) => q.id === under) ?? all.find((q) => q.id === s.frames.sel) ?? (all.length === 1 ? all[0] : undefined);
  return x ? { shape: x.id, name: x.name } : all.length ? null : { name: "a new backdrop" };
}
const under = (e: DragEvent) => document.elementsFromPoint(e.clientX, e.clientY).map((q) => q.getAttribute("data-shape")).find(Boolean) ?? undefined;

export function useDrop(session: Session | null, live: Live, on: boolean, toast: (m: string) => void) {
  const [msg, setMsg] = useState<string | null>(null), now = useRef({ session, live, on, toast });
  now.current = { session, live, on, toast };
  useEffect(() => {
    const files = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files");
    const ready = () => { const { session: s, on } = now.current; return on && s && !isAway() ? s : null; };
    const over = (e: DragEvent) => {
      if (!files(e)) return;
      e.preventDefault(); // or the browser would open the file in place of the app
      const s = ready(); if (!s) return;
      const t = s.mode === "frames" ? dropTarget(s, under(e)) : null;
      setMsg(s.mode !== "frames" ? "Open the Map or Band first" : t ? `Drop to put it on ${t.name}` : "Drop it on a shape");
    };
    const leave = (e: DragEvent) => { if (!e.relatedTarget) setMsg(null); };
    const drop = async (e: DragEvent) => {
      if (!files(e)) return;
      e.preventDefault(); setMsg(null);
      const s = ready(), list = [...(e.dataTransfer?.files ?? [])].filter((f) => f.type.startsWith("image") || isVideo(f) || isHeic(f));
      if (!s || s.mode !== "frames") return;
      if (!list.length) return now.current.toast("Only videos and photos can be dropped here.");
      const t = dropTarget(s, under(e));
      setMsg("Saving…");
      const id = await saveFiles(list, now.current.toast);
      setMsg(null);
      if (!id) return;
      if (!t || !now.current.live.attach(id, t.shape, undefined, true)) now.current.toast("Saved in Your media. Pick a shape, then tap it there.");
    };
    window.addEventListener("dragover", over); window.addEventListener("dragleave", leave); window.addEventListener("drop", drop);
    return () => { window.removeEventListener("dragover", over); window.removeEventListener("dragleave", leave); window.removeEventListener("drop", drop); };
  }, []);
  return msg;
}
