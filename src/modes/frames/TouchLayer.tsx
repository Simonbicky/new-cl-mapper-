import { send } from "../../live/bus";

/** In Perform: touching the picture leaves light where the finger goes. Places come from the picture itself, so flips and turns don't matter. */
export function TouchLayer() {
  const at = (e: React.PointerEvent) => { const el = e.currentTarget as HTMLElement, n = e.nativeEvent; send({ type: "touch", x: n.offsetX / el.clientWidth, y: n.offsetY / el.clientHeight }); };
  return <div className="touch-layer" data-touch onPointerDown={at} onPointerMove={(e) => { if (e.buttons || e.pointerType !== "mouse") at(e); }} />;
}
