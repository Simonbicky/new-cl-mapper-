// The projector's own window: opening it on the right screen, and knowing whether it's there.
import { useSyncExternalStore } from "react";
import { listen, post } from "./bus";

type Screenish = { isExtended?: boolean };
/** What to tell someone after the window opens. extended is undefined where the browser won't say (Safari, Firefox). */
export const openedMessage = (extended: boolean | undefined, moved: boolean) =>
  moved ? "Projector window is on the other screen. Click it once to fill the screen."
  : extended === false ? "Only one screen found. Plug the projector in, and set it to extend your display, not mirror it."
  : "Drag the new window onto the projector, then click it to fill the screen.";

let win: Window | null = null, lastSeen = 0, on = false, aspect = 0;
let picture = 0;
/** The app says what shape the picture is each time it lays itself out. */
export const setPicture = (a: number) => { picture = a; };
/** The shape (width ÷ height) of the picture going to the wall: the projector window's if it's open, otherwise the one on this screen. */
export const stageAspect = () => (on && aspect ? aspect : picture || window.innerWidth / window.innerHeight);
/** The picture's size in screen-like pixels, for working out true proportions. */
export const pictureSize = () => { const a = stageAspect(), h = Math.min(window.innerHeight, window.innerWidth / a); return { W: h * a, H: h }; };
/** The same, but with no projector window it goes by the whole screen, as Perform fills it. */
export const outAspect = () => (on && aspect ? aspect : typeof screen !== "undefined" && screen.height ? screen.width / screen.height : 16 / 9);
const listeners = new Set<() => void>();
const setOn = (v: boolean) => { if (v !== on) { on = v; listeners.forEach((f) => f()); } };
if (typeof window !== "undefined" && typeof BroadcastChannel !== "undefined") {
  listen((m) => { if (m.type === "alive") { lastSeen = Date.now(); const a = m.aspect ?? 0, changed = on && Math.abs(a - aspect) > 0.001; aspect = a; setOn(true); if (changed) listeners.forEach((f) => f()); } else if (m.type === "bye") setOn(false); });
  setInterval(() => { if (on && Date.now() - lastSeen > 6000) setOn(false); }, 2000); // a screen that's asleep or a crash sends no goodbye
}
export const useProjector = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => on);

export const useOutAspect = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, outAspect);

/** Opens the window (must be straight from a tap), then moves it to the other screen where the browser allows. */
export async function openProjector(): Promise<string> {
  const extended = (screen as Screenish).isExtended;
  win = window.open(`${location.pathname}#output`, "tf-output", "popup,width=1024,height=640");
  if (!win) return "The browser blocked the new window. Allow pop-ups for this site, then try again.";
  win.focus();
  let moved = false;
  const details = (window as unknown as { getScreenDetails?: () => Promise<{ screens: { availLeft: number; availTop: number; availWidth: number; availHeight: number }[]; currentScreen: unknown }> }).getScreenDetails;
  if (extended && details) try {
    const d = await details.call(window), other = d.screens.find((s) => s !== d.currentScreen);
    if (other && !win.closed) { win.moveTo(other.availLeft, other.availTop); win.resizeTo(other.availWidth, other.availHeight); moved = true; }
  } catch { /* said no to managing windows: drag it across instead */ }
  return openedMessage(extended, moved);
}
export function closeProjector() { post({ type: "close" }); win?.close(); win = null; }
