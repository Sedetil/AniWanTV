/* AniWanTV service worker: aplikasi bisa dipasang (PWA) dan tetap terbuka saat sinyal putus.
 * Hanya aset statis milik situs ini yang disimpan. API, video, gambar dari luar, dan
 * login Firebase (/__/) tidak pernah disentuh, jadi data selalu terbaru. */
const VERSION = "v2";
const SHELL = `aniwan-shell-${VERSION}`;
const ASSETS = `aniwan-assets-${VERSION}`;
const SHELL_FILES = ["/", "/favicon.svg", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png", "/site.webmanifest"];

/** File build yang benar-benar JS/CSS/gambar. Halaman HTML di alamat /assets/* = file yang sudah tidak ada. */
const isRealAsset = (res) => res.ok && !(res.headers.get("content-type") || "").includes("text/html");

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== ASSETS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/__/")) return;

  // Halaman: ambil dari jaringan dulu; kalau offline pakai salinan terakhir.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHELL).then((c) => c.put("/", copy));
          }
          return res;
        })
        .catch(() => caches.match("/").then((r) => r || Response.error()))
    );
    return;
  }

  // File build Vite (/assets/*) bernama hash, aman disimpan permanen.
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (isRealAsset(res)) {
              const copy = res.clone();
              caches.open(ASSETS).then((c) => c.put(req, copy));
            }
            return res;
          })
      )
    );
  }
});
