// Timers that stay on time when this window is hidden. Browsers slow a hidden page's own timers to one a second;
// a worker's keep going.
let worker: Worker | null | undefined, n = 0;
const waiting = new Map<number, () => void>();
function start(): Worker | null {
  try {
    const src = "const t={};onmessage=(e)=>{const{id,ms}=e.data;if(ms<0){clearTimeout(t[id]);delete t[id]}else t[id]=setTimeout(()=>{delete t[id];postMessage(id)},ms)}";
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
    w.onmessage = (e) => { const f = waiting.get(e.data); waiting.delete(e.data); f?.(); };
    return w;
  } catch { return null; }
}
export function after(f: () => void, ms: number): number {
  const id = ++n; waiting.set(id, f); worker ??= start();
  if (worker) worker.postMessage({ id, ms: Math.max(0, ms) }); else setTimeout(() => { const g = waiting.get(id); waiting.delete(id); g?.(); }, ms);
  return id;
}
export function forget(id: number) { if (waiting.delete(id)) worker?.postMessage({ id, ms: -1 }); }
