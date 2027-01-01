// The app saves the whole show, so two tabs open at once would overwrite each other's work. Only one runs at a time;
// any other shows a button to carry on there instead.
import { useEffect, useRef, useState, type ReactNode } from "react";

const NAME = "tfdemo-open";
type Where = "checking" | "here" | "elsewhere";
export function OneTab({ children }: { children: ReactNode }) {
  const [where, setWhere] = useState<Where>(() => (navigator.locks ? "checking" : "here")); // very old browsers: carry on as before
  const take = useRef<(ask: boolean) => void>(() => {});
  useEffect(() => {
    if (!navigator.locks) return;
    const ch = new BroadcastChannel(NAME);
    let letGo: (() => void) | null = null, over = false, timer = 0;
    const have = () => new Promise<void>((done) => { clearTimeout(timer); letGo = done; setWhere("here"); });
    const lost = () => { letGo = null; if (!over) setWhere("elsewhere"); };
    take.current = (ask) => {
      if (ask) ch.postMessage("moving"); // the other tab saves, then lets go
      let got = false;
      const wait = new AbortController();
      navigator.locks.request(NAME, { signal: wait.signal }, () => { got = true; return over ? undefined : have(); }).catch(() => { if (got) lost(); });
      timer = window.setTimeout(() => {
        if (got) return;
        if (!ask) { wait.abort(); return setWhere("elsewhere"); }
        wait.abort(); navigator.locks.request(NAME, { steal: true }, have).catch(lost); // it's asleep or stuck
      }, ask ? 2500 : 600);
    };
    ch.onmessage = () => { const g = letGo; if (!g) return; letGo = null; setWhere("elsewhere"); setTimeout(g, 400); };
    take.current(false);
    return () => { over = true; clearTimeout(timer); ch.close(); letGo?.(); };
  }, []);
  if (where === "here") return <>{children}</>;
  if (where === "checking") return <div className="stage" />;
  return (
    <div className="stage one-tab"><div>
      <h1>Open in another tab</h1>
      <p>Your show is open in another tab or window. Using two at once would overwrite your work, so only one runs at a time.</p>
      <button className="btn primary" onClick={() => { setWhere("checking"); take.current(true); }}>Use it here instead</button>
    </div></div>
  );
}
