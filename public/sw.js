const BASE = "/systeme-leveling";
const CACHE = "systeme-shell-v6";
const PAGES = ["/", "/quetes/", "/sport/", "/routine/", "/argent/", "/rapport/", "/vinted/", "/crypto/", "/radar/", "/podcast/", "/lecture/", "/principale/", "/reglages/"].map(
  (page) => `${BASE}${page}`,
);
const CORE = [
  `${BASE}/offline.html`,
  `${BASE}/manifest.webmanifest`,
  `${BASE}/icon-192.png`,
  `${BASE}/icon-512.png`,
  `${BASE}/icon-maskable-512.png`,
  `${BASE}/apple-touch-icon.png`,
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(
        CORE.map(async (url) => {
          try {
            const response = await fetch(url, { cache: "reload" });
            if (response.ok) await cache.put(url, response);
          } catch {
            // Une icône manquante ne bloque pas l'installation.
          }
        }),
      );
      for (const page of PAGES) {
        try {
          const response = await fetch(page, { cache: "reload" });
          if (!response.ok) continue;
          const copy = response.clone();
          await cache.put(page, response);
          const html = await copy.text();
          const found = new Set();
          const pattern = /(?:src|href)="(\/systeme-leveling\/_next\/static\/[^"]+)"/g;
          let match = pattern.exec(html);
          while (match) {
            found.add(match[1]);
            match = pattern.exec(html);
          }
          await Promise.all(
            [...found].map(async (url) => {
              const asset = await fetch(url);
              if (asset.ok) await cache.put(url, asset);
            }),
          );
        } catch {
          // Une page manquante ne doit pas empêcher l'installation.
        }
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});


async function networkFirstRadar(request, url) {
  const clean = new Request(`${url.origin}${url.pathname}`);
  try {
    const response = await fetch(request, { cache: "no-store" });
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(clean, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(clean);
    if (cached) return cached;
    return new Response("Hors ligne", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (request.mode === "navigate") {
      const home = await caches.match(`${BASE}/`);
      if (home) return home;
      const offline = await caches.match(`${BASE}/offline.html`);
      if (offline) return offline;
    }
    return new Response("Hors ligne", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(BASE)) return;
  if (url.pathname === `${BASE}/sw.js`) return;

  if (url.pathname === `${BASE}/data/radar.json` || url.pathname === `${BASE}/data/radar-history.json`) {
    event.respondWith(networkFirstRadar(request, url));
    return;
  }

  if (url.pathname.startsWith(`${BASE}/_next/static/`) || url.pathname.startsWith(`${BASE}/icon`)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  const acceptsHtml = request.mode === "navigate" || (request.headers.get("accept") || "").includes("text/html");
  const known = PAGES.includes(url.pathname) || CORE.includes(url.pathname) || url.pathname === `${BASE}/404.html`;
  if (acceptsHtml || known) event.respondWith(networkFirst(request));
});
