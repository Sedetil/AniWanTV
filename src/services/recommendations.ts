// ─── "Rekomendasi untukmu" ────────────────────────────────────────────────────
// Dari yang terakhir ditonton, dibaca, dan di-bookmark. Aturannya sama dengan
// aplikasi (lib/services/recommendation_service.dart). Dihitung di browser;
// server hanya dimintai detail judul dan isi genrenya.

import type { QueryClient } from "@tanstack/react-query";
import { animeCard, fetchAnimeAboutInfo, fetchGenreAnimes } from "@/api/anime";
import { fetchGenreComics, loadComicDetails, type LatestComic } from "@/api/comics";
import { reviewContentId, type ContentType } from "@/api/community";
import { comicApiUrl, comicSlugFromUrl, isShinigami } from "@/lib/comicRoutes";
import { isAdultRating } from "@/lib/ratings";
import type { ContinueItem } from "@/services/continueList";
import type { ComicProviderId } from "@/services/comicProgress";
import type { Bookmark } from "@/types/bookmark";

/** Judul terakhir yang dijadikan patokan selera. */
const SEEDS = 3;
const GENRES = 2;
export const MOST_PICKS = 15;

/** Genre yang terlalu umum atau khusus dewasa tidak menggambarkan selera. */
const SKIPPED_GENRES = new Set(["adult", "ecchi", "erotica", "gore", "hentai", "mature", "smut"]);

export type RecommendedAnime = ReturnType<typeof animeCard>;
export type RecommendedComic = LatestComic;

interface Item {
  url: string;
}

/** Kunci satu judul: `/anime/x`, `https://…/komik/x/`, dan `x` adalah judul yang sama. */
export const titleKey = (url: string) => reviewContentId(url);

/** ID judul yang sudah dikenal pengguna, terbaru lebih dulu: riwayat, lalu bookmark. */
export const knownTitles = (type: ContentType, history: ContinueItem[], bookmarks: Bookmark[]): string[] => {
  const ids = [
    ...history.map((i) => (type === "anime" ? i.anime?.animeId : i.comic && comicSlugFromUrl(i.comic.comicId))),
    ...bookmarks.filter((b) => b.type === type).map((b) => b.id),
  ];
  const byKey = new Map<string, string>();
  for (const id of ids) if (id && !byKey.has(titleKey(id))) byKey.set(titleKey(id), id);
  return [...byKey.values()];
};

export const seedsOf = (known: string[]) => known.slice(0, SEEDS);

const genreSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Semua calon, yang paling cocok lebih dulu. Gagal total = error, supaya dicoba lagi. */
async function rank<T extends Item>(
  seeds: string[],
  details: (id: string) => Promise<{ genres: string[]; related: T[] }>,
  genre: (slug: string) => Promise<T[]>
): Promise<T[]> {
  const found = await Promise.allSettled(seeds.map(details));
  const failed = found.find((r): r is PromiseRejectedResult => r.status === "rejected");
  if (failed && found.every((r) => r.status === "rejected")) throw failed.reason;

  const taste = new Map<string, number>();
  const scored = new Map<string, { item: T; score: number }>();
  const add = (items: T[], score: number) => {
    for (const item of items) {
      const key = titleKey(item.url);
      if (!key) continue;
      const entry = scored.get(key);
      if (entry) entry.score += score;
      else scored.set(key, { item, score });
    }
  };

  found.forEach((result, i) => {
    if (result.status === "rejected") return;
    const weight = SEEDS - i; // Yang terbaru paling menentukan.
    for (const name of result.value.genres) {
      const slug = genreSlug(name);
      if (slug && !SKIPPED_GENRES.has(slug)) taste.set(slug, (taste.get(slug) ?? 0) + weight);
    }
    add(result.value.related, weight);
  });

  const top = [...taste].sort((a, b) => b[1] - a[1]).slice(0, GENRES);
  const lists = await Promise.allSettled(top.map(([slug]) => genre(slug)));
  lists.forEach((list, i) => {
    if (list.status === "fulfilled") add(list.value, top[i][1] / 2);
  });

  return [...scored.values()].sort((a, b) => b.score - a.score).map((entry) => entry.item);
}

/** Detail judul memakai cache yang sama dengan halaman detailnya. */
export const recommendAnime = (client: QueryClient, seeds: string[]): Promise<RecommendedAnime[]> =>
  rank<RecommendedAnime>(
    seeds,
    async (id) => {
      const info = await client.fetchQuery({ queryKey: ["animeInfo", id], queryFn: () => fetchAnimeAboutInfo(id) });
      // Server mengawali daftarnya dengan judul terpopuler yang sama untuk semua
      // anime; itu bukan judul serupa.
      const popular = new Set(info.mostPopularAnimes.map((a) => a.id));
      return {
        genres: info.anime?.moreInfo?.genres ?? [],
        related: info.recommendedAnimes.filter((a) => !popular.has(a.id) && !isAdultRating(a.rating)).map(animeCard),
      };
    },
    async (slug) => (await fetchGenreAnimes(slug)).items
  );

export const recommendComics = async (
  client: QueryClient,
  seeds: string[],
  provider: ComicProviderId
): Promise<RecommendedComic[]> => {
  const comics = await rank<RecommendedComic>(
    seeds,
    async (id) => {
      const url = comicApiUrl(id);
      const detail = await client.fetchQuery({ queryKey: ["comicDetails", url], queryFn: () => loadComicDetails(url) });
      return { genres: detail.genres ?? [], related: (detail.related_comics ?? []) as RecommendedComic[] };
    },
    async (slug) => (await fetchGenreComics(slug, 1, provider)).items
  );
  return (
    comics
      // Hanya judul dari server komik yang sedang dipilih.
      .filter((c) => isShinigami(c.url) === (provider === "shinigami"))
      // Judul baru dibuka di halaman detail, bukan langsung ke chapter terakhirnya.
      .map((c) => ({ ...c, chapter_url: "" }))
  );
};
