// ─── Pengganti cover yang sudah mati ─────────────────────────────────────────
// Favorit, bookmark, dan riwayat menyimpan URL cover saat ditambahkan. Server
// gambar provider lama sudah tutup, jadi cover-nya dicari ulang dari sumber sekarang.

import { fetchAnimeAboutInfo, searchAnime } from "@/api/anime";
import { API_BASE_URL } from "@/api/client";
import { fetchComicDetails } from "@/api/comics";
import { comicApiUrl, comicSlugFromUrl } from "@/lib/comicRoutes";

export type CoverType = "anime" | "comic";
export interface FoundCover {
  image: string;
  /** ID anime di sumber sekarang; ID lama bisa membuka judul yang salah. */
  id: string;
}

/** Server yang sudah mati. Tanpa daftar ini browser menunggu ±20 detik sebelum menyerah. */
const DEAD_HOSTS = new Set(["cdn.noitatnemucod.net", "komikindo.ch", "www.komikindo.ch"]);

export function isDeadCover(url: string | null | undefined): boolean {
  if (!url) return true;
  try {
    return DEAD_HOSTS.has(new URL(url, "https://aniwan.invalid").hostname);
  } catch {
    return true;
  }
}

/**
 * Riwayat, bookmark, dan ulasan lama menyimpan alamat sampul langsung ke situs Komikindo, yang
 * tidak bisa dibuka dari banyak jaringan di Indonesia. Dialihkan ke proxy backend, sama seperti
 * alamat yang sekarang dikirim backend (coverUrl di scraper.js). Akhiran "?komik=" dari alamat
 * simpanan lama dibuang, supaya cache gambar tidak memberi sampul komikindo.to yang dulu.
 */
export function reachableCover(url: string): string {
  if (url.includes("/comics/image/wp-content/")) return url.replace(/\?komik=.*$/, "");
  const path = url.match(/^https?:\/\/(?:[\w-]+\.)*komikindo\.[a-z]+(\/wp-content\/uploads\/[^?#]+)/i)?.[1];
  if (!path || isDeadCover(url)) return url;
  return `${API_BASE_URL}/api/v2/comics/image${path}`;
}

const plain = (text?: string) =>
  (text || "").normalize("NFKD").toLowerCase().replace(/&amp;/g, "and").replace(/[^\p{L}\p{N}]+/gu, "");

async function lookup(type: CoverType, id: string, title: string): Promise<FoundCover | null> {
  if (type === "comic") {
    const image = (await fetchComicDetails(comicApiUrl(comicSlugFromUrl(id)))).image_url;
    return image ? { image, id } : null;
  }
  // ID provider lama berakhiran angka (one-piece-100): hanya judulnya yang bisa dipercaya.
  if (!/-\d+$/.test(id) || id.startsWith("donghua-")) {
    const image = (await fetchAnimeAboutInfo(id))?.anime?.info?.poster;
    if (image && !isDeadCover(image)) return { image, id };
  }
  const { animes } = await searchAnime(title);
  const slug = id.replace(/-\d+$/, "");
  const match =
    animes.find((a) => plain(a.name) === plain(title) || plain(a.jname) === plain(title)) ??
    animes.find((a) => a.id === slug || a.id.replace(/-[a-z0-9]{5}$/, "") === slug);
  return match?.poster ? { image: match.poster, id: match.id } : null;
}

// ─── Antrean & penyimpanan ───────────────────────────────────────────────────

const MAX_PARALLEL = 4;
let running = 0;
const waiting: (() => void)[] = [];

async function queued<T>(job: () => Promise<T>): Promise<T> {
  if (running >= MAX_PARALLEL) await new Promise<void>((resolve) => waiting.push(resolve));
  else running++;
  try {
    return await job();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}

const STORE_KEY = "aniwan.covers";
const STORE_DAYS = 7;
const STORE_MAX = 300;
type Stored = Record<string, FoundCover & { at: number }>;

function readStore(): Stored {
  try {
    return (JSON.parse(localStorage.getItem(STORE_KEY) || "{}") as Stored) || {};
  } catch {
    return {};
  }
}

/** Cover pengganti; hasilnya diingat 7 hari di browser ini. null bila judulnya tidak ketemu. */
export async function findCover(type: CoverType, id: string, title: string): Promise<FoundCover | null> {
  const key = `${type}:${id}`;
  const known = readStore()[key];
  if (known && Date.now() - known.at < STORE_DAYS * 86_400_000) return { image: known.image, id: known.id };
  const found = await queued(() => lookup(type, id, title));
  if (found) {
    try {
      const entries = Object.entries({ ...readStore(), [key]: { ...found, at: Date.now() } });
      localStorage.setItem(STORE_KEY, JSON.stringify(Object.fromEntries(entries.slice(-STORE_MAX))));
    } catch {
      // penyimpanan penuh / mode privat: cukup dicari lagi nanti
    }
  }
  return found;
}
