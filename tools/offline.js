// Vite injects cacheName and the complete asset list for this build.
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll(
        files.map((url) => new Request(url, { cache: "reload" })),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      const keys = await caches.keys();
      const obsolete = keys.filter(
        (key) => key.startsWith("rost-") && key !== cacheName,
      );
      await Promise.all(obsolete.map((key) => caches.delete(key)));
    })(),
  );
});

async function navigate(request) {
  try {
    const response = await fetch(request, { cache: "no-store" });
    if (
      response.ok &&
      response.headers.get("content-type")?.includes("text/html")
    )
      return response;
  } catch {
    // The local preview may be stopped even when the device is online.
  }
  const cache = await caches.open(cacheName);
  return (await cache.match("/", { ignoreVary: true })) ?? Response.error();
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (
    request.method !== "GET" ||
    new URL(request.url).origin !== self.location.origin
  )
    return;
  if (request.mode === "navigate") {
    if (!["/", "/index.html"].includes(new URL(request.url).pathname)) return;
    event.respondWith(navigate(request));
    return;
  }
  event.respondWith(
    caches
      .open(cacheName)
      .then(
        async (cache) =>
          (await cache.match(request, { ignoreVary: true })) ?? fetch(request),
      ),
  );
});
