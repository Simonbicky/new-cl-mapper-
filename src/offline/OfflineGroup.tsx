import { Btn, Group } from "../shell/ui";
import { retryOffline, saveCutout, useOffline } from "./offline";

export function OfflineGroup() {
  const o = useOffline();
  return (
    <Group title="No internet at the venue?" tip="The app saves itself on this device the first time you open it, along with the built-in clips. Your own shows, photos and videos are always kept on the device. On an iPhone, the Home Screen app and Safari each keep their own copy, so open the one you'll use at the gig once while you're online.">
      {o.state === "ready" && <p className="ok-line">✓ Saved on this device. It opens and runs with no internet.{!o.online && " You're offline now."}</p>}
      {o.state === "saving" && <p className="note">Saving the app on this device{o.total ? `: ${Math.round((o.done / o.total) * 100)}%` : "…"} Keep it open until this finishes.</p>}
      {o.state === "problem" && <><p className="warn">⚠ The app didn't finish saving, so it still needs the internet.</p><div className="btns"><Btn onClick={retryOffline}>Try again</Btn></div></>}
      {o.state === "unsupported" && <p className="warn">⚠ This browser can't save the app for offline use. A private window can cause this.</p>}
      {o.state === "ready" && (o.cutout === "yes" ? <p className="note">✓ Live camera cut-out saved too.</p> : <>
        <div className="btns"><Btn disabled={o.cutout === "saving"} onClick={saveCutout}>{o.cutout === "saving" ? "Saving…" : "Also save the live camera cut-out (14 MB)"}</Btn></div>
        <p className={o.cutout === "problem" ? "warn" : "note"}>{o.cutout === "problem" ? "⚠ That didn't download. Check the internet and try again." : "Only needed if you use Live camera ghosts."}</p>
      </>)}
      <p className="note">The phone remote still needs internet on both devices.</p>
    </Group>
  );
}
