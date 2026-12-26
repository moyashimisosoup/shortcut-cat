/* Shortcut Cat: minimal same-origin offline app cache. No analytics or remote data. */
"use strict";
const CACHE_NAME = "shortcut-cat-v018-polish-20261227";
const APP_FILES = ["./", "./index.html", "./styles.css", "./src/curriculum.js", "./src/shortcuts.js", "./src/skill-map.js", "./src/keyboard-map.js", "./src/editor.js", "./src/ui.js", "./src/app.js",
  "./app.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png",
  "./assets/cat-c08.png", "./assets/cat-c08-atlas.png", "./assets/cat-still.png", "./assets/cat-logo.png", "./assets/cat-idle.gif", "./assets/cat-blink.gif", "./assets/cat-tail.gif", "./assets/cat-walk.gif", "./assets/cat-run.gif", "./assets/cat-jump.gif", "./assets/cat-happy.gif", "./assets/cat-confused.gif", "./assets/cat-groom.gif", "./assets/cat-sleep.gif"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES.map(file => new Request(file, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(Promise.all([
    caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("shortcut-cat-") && key !== CACHE_NAME)
      .map(key => caches.delete(key)))),
    self.clients.claim()
  ]));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      // Ask the server each time, so that files of two versions are never mixed.
      const response = await fetch(request, { cache: "no-cache" });
      if (response.ok && response.type === "basic") await cache.put(request, response.clone());
      return response;
    } catch {
      const cached = await cache.match(request);
      if (cached) return cached;
      if (request.mode === "navigate") {
        const index = await cache.match("./index.html");
        if (index) return index;
      }
      return Response.error();
    }
  })());
});
