// Turon Gold: eski veb-ilova keshini butunlay tozalab, faqat «ta'mirlash» sahifasini ko'rsatish.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) await caches.delete(k);
  await self.clients.claim();
  for (const c of await self.clients.matchAll({ type: "window" })) { try { c.navigate(self.registration.scope); } catch {} }
})()));
self.addEventListener("fetch", e => {
  if (e.request.mode === "navigate") e.respondWith(fetch(self.registration.scope + "index.html", { cache: "no-store" }).catch(() => fetch(e.request)));
});
