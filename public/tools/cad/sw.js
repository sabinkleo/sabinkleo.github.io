// Offline app shell for the current CAD locale only.
// Cache local static resources and navigation HTML, never project data.
// Registered by worksheet.mjs after the first online visit.
const root = self.registration.scope;
const name = "draft-v3:" + root;
self.addEventListener("install", (event) =>
  event.waitUntil(self.skipWaiting()),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
async function refresh() {
  const cache = await caches.open(name);
  const response = await fetch(root, { cache: "reload" });
  if (!response.ok) throw Error("Sheet unavailable");
  const html = await response.clone().text();
  const assets = new Set(
    [
      ...html.matchAll(
        /(?:href|src)="(\/(?:_astro|assets)\/[^"]+\.(?:css|js))"/g,
      ),
    ].map((m) => new URL(m[1], root).href),
  );
  for (const path of [
    "/assets/vl-tokens.css",
    "/assets/fonts/space-grotesk-latin-wght-normal.woff2",
  ])
    assets.add(new URL(path, root).href);
  for (const url of assets) {
    const res = await fetch(url);
    if (!res.ok) throw Error("Missing asset");
    if (url.includes("/_astro/")) {
      const code = await res.clone().text();
      for (const [, path] of code.matchAll(
        /(?:from|import)\s*["'](\.\/[^"']+\.js)["']/g,
      ))
        assets.add(new URL(path, url).href);
    }
    await cache.put(url, res);
  }
  await cache.put(root, response);
}
self.addEventListener("message", (e) => {
  if (e.data === "prepare")
    e.waitUntil(
      refresh()
        .then(() => e.source.postMessage("cached"))
        .catch(() => {}),
    );
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.href === root) {
    e.respondWith(
      fetch(e.request).catch(async () => (await caches.open(name)).match(root)),
    );
  } else if (/^\/(?:_astro|assets)\//.test(url.pathname)) {
    e.respondWith(
      caches
        .open(name)
        .then(
          async (c) =>
            (await c.match(e.request, { ignoreVary: true })) ||
            fetch(e.request),
        ),
    );
  }
});
