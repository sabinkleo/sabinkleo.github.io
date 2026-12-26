// Offline app shell for the current CAD locale only.
// Cache local static resources and navigation HTML, never project data.
// Registered by worksheet.mjs after the first online visit.
const root = self.registration.scope;
// Commit a version only after all its resources have been fetched.
// The pointer is scoped by locale. Existing v3 caches remain a recovery path.
const prefix = "draft-shell:" + root + "@";
const index = "draft-index:" + root;
async function active() {
  const pointer = await (await caches.open(index)).match(root);
  return pointer ? await pointer.text() : "draft-v3:" + root;
}
async function cached(request) {
  return (await caches.open(await active())).match(request, {
    ignoreVary: true,
  });
}
// Este trecho registra uma função. Ela será chamada quando ocorrer o evento install.
self.addEventListener("install", (event) =>
  event.waitUntil(self.skipWaiting()),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
async function refresh() {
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
  const version = prefix + crypto.randomUUID();
  // A execução deste trecho espera o resultado da promessa antes de atribuir um valor a cache.
  const cache = await caches.open(version);
  try {
    for (const url of assets) {
      const res = await fetch(url, { cache: "reload" });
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
    await (await caches.open(index)).put(root, new Response(version));
  } catch (error) {
    await caches.delete(version);
    throw error;
  }
  for (const key of await caches.keys()) {
    if (key !== version && key.startsWith(prefix)) await caches.delete(key);
  }
}
let busy;
self.addEventListener("message", (e) => {
  if (e.data !== "prepare") return;
  busy ??= refresh().finally(() => {
    busy = null;
  });
  e.waitUntil(
    busy.then(
      () => e.source.postMessage("cached"),
      async () => {
        const offline = !navigator.onLine && (await cached(root));
        e.source.postMessage(offline ? "cached" : "unavailable");
      },
    ),
  );
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.href === root) {
    e.respondWith(fetch(e.request).catch(() => cached(root)));
  } else if (/^\/(?:_astro|assets)\//.test(url.pathname)) {
    e.respondWith(cached(e.request).then((hit) => hit || fetch(e.request)));
  }
});
