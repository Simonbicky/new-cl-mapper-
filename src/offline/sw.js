// Keeps the whole app on the device so a show runs with no internet.
// The build (vite.config.ts) fills in FILES: [address, fingerprint] for everything the app is made of.
const FILES = /*FILES*/[];
const NAME = "tf-app-" + /*VERSION*/"dev", EXTRAS = "tf-extras";
const BIG = /\/models\/(people|tap_to_cut)\.tflite$/; // kept after their first use, not up front
const EXTRA_HOST = "https://cdn.jsdelivr.net/npm/@mediapipe/";
const full = (p) => new URL(p, self.registration.scope).href;
const key = (p, print) => full(p) + "?print=" + print;
const prints = new Map(FILES.map(([p, h]) => [full(p), h]));
const appCaches = async () => (await caches.keys()).filter((k) => k.startsWith("tf-app-"));

async function tell(m) { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(m); }

/** Fetch what's new; anything unchanged is copied from the last version instead of downloaded again. */
async function fill() {
  const cache = await caches.open(NAME), old = (await appCaches()).filter((k) => k !== NAME);
  let done = 0;
  const one = async ([p, h]) => {
    const k = key(p, h);
    if (!(await cache.match(k))) {
      let r;
      for (const o of old) if ((r = await (await caches.open(o)).match(k))) break;
      if (!r) { r = await fetch(full(p), { cache: "reload" }); if (!r.ok || r.status !== 200) throw new Error("Couldn't get " + p); }
      await cache.put(k, r);
    }
    tell({ type: "offline-progress", done: ++done, total: FILES.length });
  };
  const queue = [...FILES];
  await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await one(queue.shift()); }));
}
self.addEventListener("install", (e) => e.waitUntil(fill().then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  // keep one version back: a window still open on it may yet need a piece
  const others = (await appCaches()).filter((k) => k !== NAME), born = async (k) => +((await (await caches.open(k)).match(full("born")))?.headers.get("x-born") ?? 0);
  await (await caches.open(NAME)).put(full("born"), new Response("", { headers: { "x-born": String(Date.now()) } }));
  const aged = await Promise.all(others.map(async (k) => [k, await born(k)])); aged.sort((a, b) => b[1] - a[1]);
  await Promise.all(aged.slice(1).map(([k]) => caches.delete(k)));
  await self.clients.claim();
  tell({ type: "offline-ready" });
})()));

/** Safari only plays a video if it can ask for it in pieces. */
async function piece(r, range) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(range || "");
  if (!m || (!m[1] && !m[2])) return r;
  const b = await r.blob(), n = b.size, a = m[1] ? +m[1] : Math.max(0, n - +m[2]), z = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
  if (a >= n || a > z) return new Response(null, { status: 416, headers: { "content-range": `bytes */${n}` } });
  return new Response(b.slice(a, z + 1), { status: 206, headers: { "content-type": r.headers.get("content-type") || "application/octet-stream", "content-range": `bytes ${a}-${z}/${n}`, "content-length": String(z - a + 1), "accept-ranges": "bytes" } });
}
async function saved(url) {
  const h = prints.get(url);
  if (h) { const r = await (await caches.open(NAME)).match(url + "?print=" + h); if (r) return r; }
  for (const k of await appCaches()) { const c = await caches.open(k), hit = (await c.keys()).find((q) => q.url.startsWith(url + "?print=")); if (hit) return c.match(hit); }
}
const inTime = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("slow")), ms))]);

/** Opening the app: the newest version if the internet answers quickly, otherwise the one on this device. */
async function page(req) {
  try { const r = await inTime(fetch(req), 3500); if (r.ok) return r; } catch { /* no internet, or as good as none */ }
  return (await saved(full("index.html"))) ?? fetch(req);
}
self.addEventListener("fetch", (e) => {
  const req = e.request, url = req.url.split("#")[0].split("?")[0];
  if (req.method !== "GET") return;
  if (url.startsWith(EXTRA_HOST) || (url.startsWith(self.registration.scope) && BIG.test(url))) {
    e.respondWith((async () => { const c = await caches.open(EXTRAS), had = await c.match(url); if (had) return had; const r = await fetch(req); if (r.ok) c.put(url, r.clone()); return r; })());
    return;
  }
  if (!url.startsWith(self.registration.scope) || url.endsWith("/sw.js")) return;
  if (req.mode === "navigate") return e.respondWith(page(req));
  e.respondWith((async () => { const r = await saved(url); return r ? piece(r, req.headers.get("range")) : fetch(req); })());
});
