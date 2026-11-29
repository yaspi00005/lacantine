// Service worker minimal : rend l'application installable (PWA). Les données ne sont jamais mises en cache.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
