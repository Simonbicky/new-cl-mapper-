// Saving the app on this device, and saying whether it's done.
import { useSyncExternalStore } from "react";

export type Offline = { state: "unsupported" | "saving" | "ready" | "problem"; done: number; total: number; cutout: "no" | "saving" | "yes" | "problem"; online: boolean };
const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm/";
const EXTRAS = ["vision_wasm_internal.js", "vision_wasm_internal.wasm"];
let now: Offline = { state: "saving", done: 0, total: 0, cutout: "no", online: typeof navigator === "undefined" || navigator.onLine };
const subs = new Set<() => void>();
const set = (p: Partial<Offline>) => { now = { ...now, ...p }; subs.forEach((f) => f()); };
export const useOffline = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => now);

let onFirst: (() => void) | null = null;
/** Called once, the first time the app is fully saved on this device. */
export const whenFirstSaved = (f: () => void) => { onFirst = f; };
function ready() {
  set({ state: "ready" });
  try { if (!localStorage.getItem("tfdemo-offline")) { localStorage.setItem("tfdemo-offline", "1"); onFirst?.(); } } catch { /* private window */ }
}

export async function startOffline() {
  window.addEventListener("online", () => set({ online: true })); window.addEventListener("offline", () => set({ online: false }));
  if (!("serviceWorker" in navigator) || !("caches" in window)) return set({ state: "unsupported" });
  navigator.serviceWorker.addEventListener("message", (e) => {
    if (e.data?.type === "offline-progress") set({ done: e.data.done, total: e.data.total });
    if (e.data?.type === "offline-ready") ready();
  });
  try {
    const reg = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: "none" });
    if (reg.active) ready();
    const watch = (w: ServiceWorker | null) => w?.addEventListener("statechange", () => { if (w.state === "redundant" && !reg.active) set({ state: "problem" }); });
    watch(reg.installing); reg.addEventListener("updatefound", () => watch(reg.installing));
    navigator.serviceWorker.ready.then(ready);
    navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear shows and videos when space is short
    const c = await caches.open("tfdemo-extras");
    if ((await Promise.all(EXTRAS.map((f) => c.match(WASM + f)))).every(Boolean)) set({ cutout: "yes" });
  } catch { set({ state: now.state === "ready" ? "ready" : "problem" }); }
}
/** Try again after a failed download. */
export async function retryOffline() { set({ state: "saving", done: 0 }); await (await navigator.serviceWorker.getRegistration())?.unregister(); await startOffline(); }

/** The live camera cut-out comes from another site, so it's saved separately. */
export async function saveCutout() {
  set({ cutout: "saving" });
  try {
    const c = await caches.open("tfdemo-extras");
    for (const f of EXTRAS) if (!(await c.match(WASM + f))) { const r = await fetch(WASM + f); if (!r.ok) throw new Error(); await c.put(WASM + f, r); }
    set({ cutout: "yes" });
  } catch { set({ cutout: "problem" }); }
}
