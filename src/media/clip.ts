// Clip settings: play part of a video, change its speed, or start it late. A shape with settings gets its own
// player; shapes with the same settings share one. Players of the same part of the same video are kept exactly
// as far apart as their "start late" settings say.
import type { ClipSet } from "../store/session";
import { drawnVideo } from "./play";
import { loopsFor, loopSettings } from "./loop";

const mod = (a: number, n: number) => (n > 0 ? ((a % n) + n) % n : 0);
const LAST = 0.04; // stop this far short of the end point, so the next frame is never seen
/** The part that plays, in seconds of the video. */
export function span(c: ClipSet, dur: number) {
  const a = Math.min(Math.max(0, c.in ?? 0), Math.max(0, dur - 0.2)), z = Math.max(a + 0.2, Math.min(dur, c.out ?? dur));
  return { a, z, len: z - a, whole: a === 0 && z >= dur };
}
/** Nothing set: the plain, shared player will do. */
export const clipOf = (c?: ClipSet): ClipSet | undefined => (c && (c.in || c.out || c.late || (c.speed && c.speed !== 1)) ? c : undefined);
/** Where a looping player should be, given another that started `ahead` seconds sooner. */
export const follow = (lead: number, ahead: number, speed: number, a: number, len: number) => a + mod(lead - a - ahead * speed, len);
/** The shortest way round the loop from where it is to where it should be. */
export const gap = (want: number, is: number, len: number) => { const d = mod(want - is, len); return d > len / 2 ? d - len : d; };

class Player {
  v: HTMLVideoElement; owners = new Set<string>(); asked = performance.now();
  private timer = 0; private ready = false; private resting = false; private jumped = 0;
  constructor(public id: string, url: string, public clip: ClipSet, onError: () => void) {
    this.v = drawnVideo(url, id, { loop: () => this.loops(), restart: () => this.restart() });
    this.v.addEventListener("error", onError);
    const begin = () => { if (this.ready) return; this.ready = true; this.fromTop(); };
    if (this.v.readyState >= 1) begin(); else this.v.addEventListener("loadedmetadata", begin);
  }
  get want() { return loopsFor(loopSettings(), this.id); }
  get speed() { return Math.min(4, Math.max(0.1, this.clip.speed ?? 1)); }
  get s() { return span(this.clip, Number.isFinite(this.v.duration) ? this.v.duration : 0); }
  get running() { return this.ready && !this.v.paused && !this.v.seeking && this.v.readyState >= 2; }
  private go() { delete this.v.dataset.held; Promise.resolve(this.v.play()).catch(() => {}); }
  private hold() { this.v.dataset.held = "1"; this.v.pause(); } // on purpose: a tap on the screen mustn't start it
  private seek(t: number) { this.v.currentTime = t; this.jumped = performance.now(); }
  /** First play: a looping clip joins the loop already running late; a play-once clip waits its turn on its first frame. */
  private fromTop() {
    const { a, len } = this.s; this.v.playbackRate = this.speed; this.v.loop = this.want && this.s.whole;
    if (!this.want) return this.restart();
    this.seek(a + mod(-(this.clip.late ?? 0) * this.speed, len)); this.go();
  }
  restart() {
    clearTimeout(this.timer); if (!this.ready) return;
    this.v.loop = false; this.v.playbackRate = this.speed; this.seek(this.s.a);
    const late = this.clip.late ?? 0;
    if (late > 0) { this.hold(); this.timer = window.setTimeout(() => this.go(), late * 1000); } else this.go();
  }
  loops() {
    if (!this.ready) return;
    const done = this.v.ended || this.v.dataset.held === "1"; this.v.loop = this.want && this.s.whole;
    if (this.want && done && !this.resting) { clearTimeout(this.timer); this.fromTop(); }
  }
  set(c: ClipSet) {
    const was = this.clip; this.clip = c; if (!this.ready) return;
    const { a, z } = this.s; this.v.playbackRate = this.speed; this.v.loop = this.want && this.s.whole;
    if ((c.in ?? 0) !== (was.in ?? 0)) this.seek(a); // show the new first or last moment while it's being set
    else if (c.out !== was.out) this.seek(Math.max(a, z - 1));
    else return;
    clearTimeout(this.timer); this.go();
  }
  /** Every frame it's on screen: go round again, or stop, at the end point. */
  check() {
    this.asked = performance.now();
    if (!this.ready) return;
    if (this.resting) { this.resting = false; this.go(); }
    const { a, z, whole } = this.s, t = this.v.currentTime;
    if (whole || this.v.seeking) return;
    if (this.v.ended || t >= z - LAST) { if (this.want) { this.seek(a); this.go(); } else if (!this.v.ended && !this.v.paused) this.hold(); }
    else if (t < a - 0.1) this.seek(a);
  }
  /** Off screen for a while: don't waste the phone's effort. */
  rest() { if (!this.resting && !this.v.paused) { this.resting = true; this.hold(); } }
  keepTo(lead: number, ahead: number) {
    const { a, len } = this.s, err = gap(follow(lead, ahead, this.speed, a, len), this.v.currentTime, len);
    if (Math.abs(err) > 0.4) { if (performance.now() - this.jumped > 1500) { this.v.playbackRate = this.speed; this.seek(a + mod(this.v.currentTime + err - a, len)); } }
    else this.v.playbackRate = Math.abs(err) > 0.05 ? this.speed * (1 + Math.max(-0.1, Math.min(0.1, err * 0.5))) : this.speed;
  }
  end() { clearTimeout(this.timer); this.hold(); this.v.removeAttribute("src"); this.v.load(); this.v.remove(); }
}

const players = new Set<Player>(), byOwner = new Map<string, Player>();
let ticking = 0, lastAsk = 0;
const MAX = 8; // phones can only play so many at once
const same = (a: ClipSet, b: ClipSet) => (a.in ?? 0) === (b.in ?? 0) && a.out === b.out && (a.speed ?? 1) === (b.speed ?? 1);

/** The video for one shape (or window), with its clip settings. */
export function clipVideo(owner: string, id: string, url: string, clip: ClipSet, plain: (id: string) => HTMLVideoElement | null, onError: () => void): HTMLVideoElement {
  lastAsk = performance.now();
  let p = byOwner.get(owner);
  if (!p || p.id !== id || !(same(p.clip, clip) && (p.clip.late ?? 0) === (clip.late ?? 0))) {
    const twin = [...players].find((x) => x.id === id && same(x.clip, clip) && (x.clip.late ?? 0) === (clip.late ?? 0));
    if (twin || !p || p.id !== id || p.owners.size > 1) { // otherwise this shape has the player to itself: change it in place
      p?.owners.delete(owner);
      p = twin ?? new Player(id, url, clip, onError);
      players.add(p); p.owners.add(owner); byOwner.set(owner, p);
      if (twin && !twin.want) twin.restart(); // a play-once clip coming back on starts again
    } else p.set(clip);
  }
  p.check();
  if (!ticking) ticking = window.setInterval(() => tick(plain), 250);
  return p.v;
}
function tick(plain: (id: string) => HTMLVideoElement | null) {
  const idle = [...players].filter((p) => lastAsk - p.asked > 4000);
  idle.forEach((p) => p.rest());
  for (const p of idle.sort((a, b) => a.asked - b.asked)) { if (players.size <= MAX) break; players.delete(p); p.owners.forEach((o) => byOwner.get(o) === p && byOwner.delete(o)); p.end(); }
  const groups: Player[][] = [];
  for (const p of players) if (p.want && p.running && !idle.includes(p)) { const g = groups.find((x) => x[0].id === p.id && same(x[0].clip, p.clip)); if (g) g.push(p); else groups.push([p]); }
  for (const g of groups) {
    g.sort((a, b) => (a.clip.late ?? 0) - (b.clip.late ?? 0));
    const whole = g[0].s.whole && g[0].speed === 1 ? plain(g[0].id) : null; // shapes playing the same video untouched
    const lead = whole && !whole.paused && whole.loop ? { t: whole.currentTime, late: 0 } : { t: g[0].v.currentTime, late: g[0].clip.late ?? 0 };
    for (const p of g) if (p !== g[0] || lead.t !== p.v.currentTime) p.keepTo(lead.t, (p.clip.late ?? 0) - lead.late);
  }
}
