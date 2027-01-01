import { clipOf, span } from "../../media/clip";
import { useVideoInfo } from "../../media/ClipEditor";
import { Btn } from "../../shell/ui";
import type { Content, FramesState, Surface } from "../../store/session";
import { surfaceContent } from "./layouts";

const middle = (s: Surface) => s.corners.reduce((a, p) => a + p.x, 0) / 4;
/** Every single-picture shape showing this video gets this one's trim and speed, each running an equal step behind the one to its left. */
export function spread(surfaces: Surface[], from: Content, dur: number): Surface[] {
  const mine = surfaces.filter((s) => !s.cells && surfaceContent(s).kind === "media" && surfaceContent(s).mediaId === from.mediaId).sort((a, b) => middle(a) - middle(b));
  const runs = span(from.clip ?? {}, dur).len / (from.clip?.speed ?? 1), late = new Map(mine.map((s, i) => [s.id, Math.round((i * runs * 100) / mine.length) / 100]));
  return surfaces.map((s) => (late.has(s.id) ? { ...s, content: { ...surfaceContent(s), clip: clipOf({ ...from.clip, late: late.get(s.id) || undefined }) } } : s));
}
export function SpreadButton({ f, content, onChange }: { f: FramesState; content: Content; onChange: (s: Surface[]) => void }) {
  const { dur } = useVideoInfo(content.mediaId);
  const n = f.surfaces.filter((s) => !s.cells && surfaceContent(s).kind === "media" && surfaceContent(s).mediaId === content.mediaId).length;
  if (n < 2 || !dur) return null;
  return <div className="btns"><Btn onClick={() => onChange(spread(f.surfaces, content, dur))}>Spread them out ({n} shapes show this video)</Btn></div>;
}
