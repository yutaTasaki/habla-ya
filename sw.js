// オフラインで動かすための Service Worker
// いつもネットの新しい物を先に使うので、ふだんは VERSION を変えなくてよい
const VERSION = "habla-ya-v1";
const SHELL = [
  "./", "index.html", "manifest.webmanifest", "css/app.css",
  "js/main.js", "js/core.js", "js/parts.js", "js/judge.js", "js/speech.js", "js/sfx.js", "js/fx.js", "js/chars.js",
  "js/modes/home.js", "js/modes/loteria.js", "js/modes/drill.js", "js/modes/listen.js", "js/modes/mision.js", "js/modes/historia.js", "js/modes/settings.js",
  "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
  "packs/index.json",
];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(SHELL);
    // packs/index.json に書いてあるレベルも全部入れておく
    try {
      const idx = await (await fetch("packs/index.json", {cache: "no-cache"})).json();
      await c.addAll((idx.packs || []).map(f => "packs/" + f));
    } catch (err) {}
    self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION && k !== "fonts") await caches.delete(k);
    await self.clients.claim();
  })());
});

// ネットに時間がかかるときは、3秒であきらめてキャッシュを使う
function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms)); }

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // 文字（Google Fonts）：一度読んだらキャッシュから
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith((async () => {
      const c = await caches.open("fonts");
      const hit = await c.match(req);
      if (hit) return hit;
      try { const res = await fetch(req); c.put(req, res.clone()); return res; } catch (err) { return new Response("", {status: 504}); }
    })());
    return;
  }
  if (url.origin !== location.origin) return;
  // 同じサイトの物は全部「まずネット（3秒まで）、だめならキャッシュ」：
  // 直しや新しいレベルが、開き直したときにすぐ届くように。機内モードではキャッシュで動く
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    try {
      const res = await Promise.race([fetch(req, {cache: "no-cache"}), timeout(3000)]);
      if (res.ok) c.put(req, res.clone());
      return res;
    } catch (err) {
      return (await c.match(req, {ignoreSearch: true})) || (req.mode === "navigate" ? await c.match("index.html") : new Response("", {status: 504}));
    }
  })());
});
