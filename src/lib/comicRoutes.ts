// ─── Route & URL komik (Server 1 Komikindo, Server 2 Shinigami) ───────────────
// Backend mengembalikan:
//   Komikindo  : URL penuh, mis. https://komikindo.ch/komik/<slug>/ dan
//                https://komikindo.ch/<chapter-slug>/
//   Shinigami  : ID berprefix, mis. shinigami:<manga_id> dan shinigami:<chapter_id>
// Route web    : /comic/<slug|shinigami:id> dan /read/<slug|shinigami:id>
// Backend mengenali server dari prefix "shinigami:"; path relatif Komikindo
// dilengkapi domainnya oleh backend (comic-validator.ts).

import type { ComicProviderId } from "@/services/comicProgress";
import { API_BASE_URL } from "@/api/client";

export const SHINIGAMI_PREFIX = "shinigami:";

export const isShinigami = (value: string) => value.startsWith(SHINIGAMI_PREFIX);

export const providerOf = (slugOrUrl: string): ComicProviderId =>
  isShinigami(slugOrUrl) ? "shinigami" : "komikindo";

/** Slug untuk route /comic/<slug> dari URL komik backend. */
export const comicSlugFromUrl = (url: string): string => {
  if (isShinigami(url)) return url;
  const match = url.match(/\/komik\/([^/]+)\/?$/);
  if (match) return match[1];
  return url.replace(/^https?:\/\/[^/]+/, "").replace(/^\/?komik\//, "").replace(/^\/|\/$/g, "");
};

/** Slug untuk route /read/<slug> dari URL chapter backend. */
export const chapterSlugFromUrl = (url: string): string => {
  if (isShinigami(url)) return url;
  const parts = url.replace(/\/+$/, "").split("/");
  return parts[parts.length - 1] || "";
};

export const comicPath = (url: string) => `/comic/${comicSlugFromUrl(url)}`;
export const chapterPath = (url: string) => `/read/${chapterSlugFromUrl(url)}`;

/** Nilai `url` yang dikirim ke /comic-details dari slug route. */
export const comicApiUrl = (slug: string) => (isShinigami(slug) ? slug : `/komik/${slug}/`);

/** Host gambar yang bisa dimuat langsung oleh browser (tanpa proteksi hotlink). */
const DIRECT_IMAGE_HOSTS = /(^|\.)(googleusercontent\.com|blogspot\.com|bp\.blogspot\.com)$/i;

/**
 * `src` gambar halaman chapter. CDN gambar Komikindo menolak request browser
 * (403 karena Sec-Fetch-Site/Referer), jadi backend mengirim link proxy
 * bertanda tangan (`/api/v2/comics/image?t=...`). Shinigami dan Blogger dimuat
 * langsung. Cabang terakhir hanya untuk backend lama yang belum mengirim link itu.
 */
export const chapterImageSrc = (url: string, provider: ComicProviderId): string => {
  if (url.startsWith("/api/")) return `${API_BASE_URL}${url}`;
  if (provider !== "komikindo") return url;
  try {
    const { hostname, protocol } = new URL(url);
    if (protocol !== "https:" || DIRECT_IMAGE_HOSTS.test(hostname)) return url;
  } catch {
    return url;
  }
  return `${API_BASE_URL}/api/v2/comics/image?url=${encodeURIComponent(url)}`;
};

/** Nilai `url` yang dikirim ke /chapter-images dari slug route. */
export const chapterApiUrl = (slug: string) => (isShinigami(slug) ? slug : `/${slug}/`);
