type Playable = { paused: boolean; play: () => Promise<void> | void };

/** iOS can refuse autoplay (Low Power Mode); retry on a tap. Refusals are ignored. */
export function playAll(videos: Iterable<Playable>) {
  for (const v of videos) if (v.paused) Promise.resolve(v.play()).catch(() => {});
}

/** Videos made outside the page (Three.js textures) so they can be restarted and paused too. */
export const offscreenVideos = new Set<HTMLVideoElement>();
export const playEverything = () => playAll([...document.querySelectorAll("video"), ...offscreenVideos]);
