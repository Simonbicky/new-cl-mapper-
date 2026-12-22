import { trackVideo } from "./loop";

type Playable = { paused: boolean; ended?: boolean; play: () => Promise<void> | void };

/** iOS can refuse autoplay (Low Power Mode); retry on a tap. Refusals are ignored. A play-once video that has finished stays on its last frame. */
export function playAll(videos: Iterable<Playable>) {
  for (const v of videos) if (v.paused && !v.ended) Promise.resolve(v.play()).catch(() => {});
}

/** A video that gets drawn into a canvas or a 3D scene. WebKit (every iPhone browser) doesn't run a video that
 * isn't on the page, so it sits there two pixels big and all but invisible. */
let holder: HTMLElement | null = null;
export function drawnVideo(url: string, id: string): HTMLVideoElement {
  if (!holder) {
    holder = document.createElement("div");
    holder.style.cssText = "position:fixed;left:0;bottom:0;width:2px;height:2px;overflow:hidden;opacity:0.01;pointer-events:none;z-index:-1";
    document.body.appendChild(holder);
  }
  const v = Object.assign(document.createElement("video"), { src: url, muted: true, loop: true, playsInline: true, autoplay: true });
  v.setAttribute("playsinline", "");
  v.style.cssText = "position:absolute;left:0;top:0;width:2px;height:2px";
  holder.appendChild(v);
  trackVideo(v, id);
  playAll([v]);
  return v;
}

export const playEverything = () => playAll(document.querySelectorAll("video"));
