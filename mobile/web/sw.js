// Turon Gold veb-ilova (iPhone) service worker.
// 1) <scope>tgfs/… — foydalanuvchi fayllari (loyihalar, rasmlar, ovozlar, videolar) brauzer xotirasidan beriladi;
//    video/audio uchun Range (qism-qism o'qish) qo'llanadi — iPhone Safari busiz videoni o'ynatmaydi.
// 2) Dastur fayllari: avval internetdan (yangilanish darhol keladi), internet bo'lmasa — xotiradan.
var APP = "tg-app-__VERSION__", FILES = "tg-files";
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== APP && x !== FILES; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); }));
});
function ranged(req, res) {
  var h = req.headers.get("range"); if (!h) return res;
  return res.blob().then(function (b) {
    var m = /bytes=(\d*)-(\d*)/.exec(h), size = b.size, s, e;
    if (!m) return new Response(b, { status: 200, headers: res.headers });
    if (m[1] === "") { s = Math.max(0, size - (+m[2] || 0)); e = size - 1; } else { s = +m[1]; e = m[2] === "" ? size - 1 : Math.min(+m[2], size - 1); }
    if (s >= size || s > e) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
    return new Response(b.slice(s, e + 1), { status: 206, headers: { "Content-Type": res.headers.get("Content-Type") || "application/octet-stream", "Content-Range": "bytes " + s + "-" + e + "/" + size, "Content-Length": String(e - s + 1), "Accept-Ranges": "bytes" } });
  });
}
self.addEventListener("fetch", function (e) {
  var req = e.request; if (req.method !== "GET") return;
  var url = new URL(req.url); if (url.origin !== location.origin) return;
  var scope = self.registration.scope;
  if (req.url.indexOf(scope + "tgfs/") === 0) {
    var key = url.origin + url.pathname;
    e.respondWith(caches.open(FILES).then(function (c) { return c.match(key); }).then(function (r) { return r ? ranged(req, r) : new Response("Topilmadi", { status: 404 }); }));
    return;
  }
  e.respondWith(fetch(req).then(function (res) {
    if (res.ok && res.status === 200 && !req.headers.get("range")) { var cp = res.clone(); caches.open(APP).then(function (c) { c.put(req, cp); }); }
    return res;
  }).catch(function () { return caches.match(req, { ignoreSearch: true }).then(function (r) { return r || new Response("Internet yo'q", { status: 503 }); }); }));
});
