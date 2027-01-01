import { trackVideo, type Driver } from "./loop";

type Playable = { paused: boolean; ended?: boolean; /** held: stopped on purpose */ dataset?: { held?: string }; play: () => Promise<void> | void };

/** iOS can refuse autoplay (Low Power Mode); retry on a tap. Refusals are ignored. A play-once video that has finished stays on its last frame. */
export function playAll(videos: Iterable<Playable>) {
  for (const v of videos) if (v.paused && !v.ended && !v.dataset?.held) Promise.resolve(v.play()).catch(() => {});
}

/** A video that gets drawn into a canvas or a 3D scene. WebKit (every iPhone browser) doesn't run a video that
 * isn't on the page, so it sits there two pixels big and all but invisible. */
let holder: HTMLElement | null = null;
export function drawnVideo(url: string, id: string, driver?: Driver): HTMLVideoElement {
  if (!holder) {
    holder = document.createElement("div");
    holder.style.cssText = "position:fixed;left:0;bottom:0;width:2px;height:2px;overflow:hidden;opacity:0.01;pointer-events:none;z-index:-1";
    document.body.appendChild(holder);
  }
  const v = Object.assign(document.createElement("video"), { src: url, muted: true, loop: true, playsInline: true, autoplay: !driver });
  v.setAttribute("playsinline", "");
  v.style.cssText = "position:absolute;left:0;top:0;width:2px;height:2px";
  holder.appendChild(v);
  const forget = trackVideo(v, id, driver);
  if (driver) v.addEventListener("emptied", () => { if (!v.isConnected || !v.getAttribute("src")) forget(); }); else playAll([v]);
  return v;
}

export const playEverything = () => playAll(document.querySelectorAll("video"));
