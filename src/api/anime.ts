// ─── Anime: backend AniWan /api/v2/hianime/* ──────────────────────────────────

import { LATEST_EPISODE, watchPath } from "@/lib/routes";
import { API_BASE_URL, apiRequest, decodeEntities, unwrapData, handleApiError } from "./client";
import type {
  AnimeAboutInfo,
  AnimeBasic,
  AnimeHomePage,
  AnimeQtipInfo,
  AZListResponse,
  CategoryResponse,
  EpisodeCategory,
  EpisodeServersResponse,
  EpisodesResponse,
  GenreOption,
  LatestAnime,
  NextEpisodeSchedule,
  ScheduleResponse,
  SearchResponse,
  SearchSuggestion,
  StreamingLinks,
  TopAnime,
} from "./types";

const HIANIME = "/api/v2/hianime";

/**
 * Backend menulis URL proxy (m3u8/vtt) sebagai URL absolut ke host-nya sendiri.
 * Saat dev (API_BASE_URL kosong) jadikan relatif supaya lewat proxy Vite, bukan
 * request lintas origin dari localhost.
 * Sebagian URL dikirim relatif (mis. subtitle unggahan admin
 * `/api/v2/hianime/subtitle/:id`): di produksi harus diarahkan ke host backend,
 * kalau tidak Vercel membalasnya dengan index.html (subtitle 0 cue).
 */
const toClientUrl = (url: string): string => {
  if (!url) return url;
  if (API_BASE_URL) return url.startsWith("/") && !url.startsWith("//") ? `${API_BASE_URL}${url}` : url;
  const match = url.match(/^https?:\/\/[^/]+(\/api\/v2\/.*)$/);
  return match ? match[1] : url;
};

/** GET dan ambil `data`; gagal → kembalikan `fallback` (untuk daftar/halaman utama). */
async function getOr<T>(path: string, fallback: T, auth: "optional" | false = false): Promise<T> {
  try {
    return decodeEntities(unwrapData<T>(await apiRequest(path, { auth }))) ?? fallback;
  } catch (error) {
    return fallback;
  }
}

const emptyCategory = (page: number): CategoryResponse => ({
  animes: [],
  currentPage: page,
  totalPages: 0,
  hasNextPage: false,
});

// ─── Home & daftar ────────────────────────────────────────────────────────────

declare global {
  interface Window {
    /** Jawaban /hianime/home yang sudah diminta index.html sebelum JavaScript selesai diunduh. */
    __aniwanHome?: Promise<unknown>;
  }
}

const parseHome = (json: unknown) => decodeEntities(unwrapData<Partial<AnimeHomePage>>(json));

/** Hanya untuk pemuatan pertama; setelah itu data selalu diminta baru. */
const takeEarlyHome = async (): Promise<Partial<AnimeHomePage> | null> => {
  const early = window.__aniwanHome;
  delete window.__aniwanHome;
  try {
    return early ? parseHome(await early) : null;
  } catch {
    return null;
  }
};

export const fetchAnimeHomePage = async (): Promise<AnimeHomePage> => {
  // Tanpa token: web hanya memakai bagian yang sama untuk semua akun (bukan
  // latestEpisodeAnimes), jadi verifikasi akun di backend cuma memperlambat.
  return withDefaults((await takeEarlyHome()) ?? (await getOr<Partial<AnimeHomePage>>(`${HIANIME}/home`, {})));
};

/** Jawaban mentah /hianime/home → data beranda. */
export const toHomePage = (json: unknown): AnimeHomePage => withDefaults(parseHome(json));

function withDefaults(data: Partial<AnimeHomePage>): AnimeHomePage {
  return {
    genres: data.genres || [],
    latestEpisodeAnimes: data.latestEpisodeAnimes || [],
    spotlightAnimes: data.spotlightAnimes || [],
    top10Animes: data.top10Animes || { today: [], week: [], month: [] },
    topAiringAnimes: data.topAiringAnimes || [],
    topUpcomingAnimes: data.topUpcomingAnimes || [],
    trendingAnimes: data.trendingAnimes || [],
    mostPopularAnimes: data.mostPopularAnimes || [],
    mostFavoriteAnimes: data.mostFavoriteAnimes || [],
    latestCompletedAnimes: data.latestCompletedAnimes || [],
    _provider: data._provider || "AniWan",
  };
};

export const fetchAnimeAZList = async (sortOption = "all", page = 1): Promise<AZListResponse> => {
  const data = await getOr<Partial<AZListResponse>>(
    `${HIANIME}/azlist/${encodeURIComponent(sortOption)}?page=${page}`,
    {}
  );
  return {
    sortOption: data.sortOption || sortOption,
    animes: data.animes || [],
    totalPages: data.totalPages || 0,
    currentPage: data.currentPage || page,
    hasNextPage: Boolean(data.hasNextPage),
  };
};

const fetchList = async (path: string, page: number): Promise<CategoryResponse> => {
  const data = await getOr<Partial<CategoryResponse>>(`${path}?page=${page}`, {});
  return {
    ...emptyCategory(page),
    ...data,
    animes: data.animes || [],
    currentPage: data.currentPage || page,
    hasNextPage: Boolean(data.hasNextPage),
  };
};

/** Kategori: "recently-updated", "most-popular", "most-favorite", "subbed-anime", dll. */
export const fetchCategoryAnimes = (category: string, page = 1) =>
  fetchList(`${HIANIME}/category/${encodeURIComponent(category)}`, page);

export const fetchProducerAnimes = (name: string, page = 1) =>
  fetchList(`${HIANIME}/producer/${encodeURIComponent(name)}`, page);

// ─── Search ───────────────────────────────────────────────────────────────────

export const searchAnime = async (query: string, page = 1): Promise<SearchResponse> => {
  const empty: SearchResponse = {
    animes: [],
    mostPopularAnimes: [],
    currentPage: page,
    totalPages: 0,
    hasNextPage: false,
  };
  if (!query.trim()) return empty;
  const params = new URLSearchParams({ q: query, page: String(page) });
  const data = await getOr<Partial<SearchResponse>>(`${HIANIME}/search?${params}`, {});
  return {
    ...empty,
    animes: data.animes || [],
    mostPopularAnimes: data.mostPopularAnimes || [],
    currentPage: data.currentPage || page,
    totalPages: data.totalPages || 0,
    hasNextPage: Boolean(data.hasNextPage),
  };
};

export const fetchSearchSuggestions = async (query: string): Promise<SearchSuggestion[]> => {
  if (!query.trim()) return [];
  const data = await getOr<{ suggestions?: SearchSuggestion[] }>(
    `${HIANIME}/search/suggestion?q=${encodeURIComponent(query)}`,
    {}
  );
  return data.suggestions || [];
};

// ─── Jadwal ─────────────────────────────────────────────────────────────────

/** @param date format yyyy-mm-dd */
export const fetchAnimeSchedule = async (date: string): Promise<ScheduleResponse> => {
  const data = await getOr<Partial<ScheduleResponse>>(
    `${HIANIME}/schedule?date=${encodeURIComponent(date)}`,
    {}
  );
  return { scheduledAnimes: data.scheduledAnimes || [] };
};

/** Detik epoch → "09:00" menurut zona waktu pengunjung. */
const localTime = (timestamp: number) => {
  const d = new Date(timestamp * 1000);
  return [d.getHours(), d.getMinutes()].map((n) => String(n).padStart(2, "0")).join(":");
};

const DAY_INDEX: Record<string, number> = {
  minggu: 0, senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, sabtu: 6,
};

/**
 * Jadwal satu hari menurut waktu pengunjung (dipakai halaman Schedule). Backend
 * mengelompokkan per tanggal UTC, jadi satu hari lokal bisa mengambil dua tanggal.
 */
export const fetchReleaseSchedule = async (day: string) => {
  try {
    const dayNumber = DAY_INDEX[day.toLowerCase()];
    if (dayNumber === undefined) throw new Error(`Hari tidak valid: ${day}`);

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() + ((dayNumber - start.getDay() + 7) % 7));
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const utcDates = new Set([start, new Date(end.getTime() - 1)].map((d) => d.toISOString().split("T")[0]));
    const days = await Promise.all([...utcDates].map(fetchAnimeSchedule));
    const scheduledAnimes = days
      .flatMap((d) => d.scheduledAnimes)
      .filter(({ airingTimestamp: t }) => t * 1000 >= start.getTime() && t * 1000 < end.getTime())
      .sort((a, b) => a.airingTimestamp - b.airingTimestamp);

    return {
      day: day.charAt(0).toUpperCase() + day.slice(1),
      schedule: scheduledAnimes.map((anime) => ({
        id: anime.id,
        title: anime.name,
        url: `/anime/${anime.id}`,
        image_url: "",
        rating: "N/A",
        time: localTime(anime.airingTimestamp),
        episode: anime.episode ? `Eps ${anime.episode}` : "N/A",
        genres: [] as string[],
        type: "TV",
      })),
      available_days: ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"],
    };
  } catch (error) {
    return handleApiError(error);
  }
};

// ─── Detail, episode, streaming (melempar error) ──────────────────────────────

export const fetchAnimeAboutInfo = async (animeId: string): Promise<AnimeAboutInfo> => {
  const data = decodeEntities(
    unwrapData<AnimeAboutInfo>(await apiRequest(`${HIANIME}/anime/${encodeURIComponent(animeId)}`))
  );
  return {
    ...data,
    seasons: data.seasons || [],
    relatedAnimes: data.relatedAnimes || [],
    recommendedAnimes: data.recommendedAnimes || [],
    mostPopularAnimes: data.mostPopularAnimes || [],
  };
};

export const fetchAnimeQtipInfo = async (animeId: string): Promise<AnimeQtipInfo> => {
  const data = unwrapData<Partial<AnimeAboutInfo>>(
    await apiRequest(`${HIANIME}/qtip/${encodeURIComponent(animeId)}`)
  );
  const info = data.anime?.info;
  const more = data.anime?.moreInfo;
  return {
    id: info?.id || animeId,
    name: info?.name || "",
    jname: more?.japanese || "",
    synonyms: more?.synonyms || "",
    malscore: more?.malscore || "N/A",
    quality: info?.stats.quality || "N/A",
    episodes: info?.stats.episodes || { sub: 0, dub: 0 },
    type: info?.stats.type || "N/A",
    description: info?.description || "",
    aired: more?.aired || "N/A",
    status: more?.status || "N/A",
    genres: more?.genres || [],
  };
};

export const fetchAnimeEpisodes = async (animeId: string): Promise<EpisodesResponse> => {
  const data = decodeEntities(
    unwrapData<Partial<EpisodesResponse>>(await apiRequest(`${HIANIME}/anime/${encodeURIComponent(animeId)}/episodes`))
  );
  return { totalEpisodes: data.totalEpisodes || 0, episodes: data.episodes || [] };
};

export const fetchNextEpisodeSchedule = async (animeId: string): Promise<NextEpisodeSchedule> => {
  const data = await getOr<Partial<NextEpisodeSchedule>>(
    `${HIANIME}/anime/${encodeURIComponent(animeId)}/next-episode-schedule`,
    {}
  );
  return {
    airingISOTimestamp: data.airingISOTimestamp || null,
    airingTimestamp: data.airingTimestamp || null,
    secondsUntilAiring: data.secondsUntilAiring || null,
  };
};

export const fetchEpisodeServers = async (animeEpisodeId: string): Promise<EpisodeServersResponse> => {
  const data = unwrapData<Partial<EpisodeServersResponse>>(
    await apiRequest(`${HIANIME}/episode/servers?animeEpisodeId=${encodeURIComponent(animeEpisodeId)}`)
  );
  return {
    episodeId: data.episodeId || animeEpisodeId,
    episodeNo: data.episodeNo || 0,
    sub: data.sub || [],
    dub: data.dub || [],
    raw: data.raw || [],
    _provider: data._provider,
  };
};

/** Thumbnail kecil satu episode; 404 bila episodenya tidak punya. */
export const episodeThumbnailUrl = (animeEpisodeId: string) =>
  `${API_BASE_URL}${HIANIME}/episode/thumbnail?id=${encodeURIComponent(animeEpisodeId)}`;

/**
 * Sumber video satu episode. Token login dikirim bila ada: backend mengunci
 * episode di atas batas gratis (ApiError.isLocked, status 401/403).
 */
export const fetchEpisodeStreamingLinks = async (
  animeEpisodeId: string,
  server = "hd-1",
  category: EpisodeCategory = "sub"
): Promise<StreamingLinks> => {
  const params = new URLSearchParams({ animeEpisodeId, server, category });
  const data = unwrapData<Partial<StreamingLinks>>(
    await apiRequest(`${HIANIME}/episode/sources?${params}`, { auth: "optional" })
  );
  const withUrl = <T extends { url: string }>(items: T[] = []) =>
    items.map((item) => ({ ...item, url: toClientUrl(item.url) }));
  return {
    sources: withUrl(data.sources),
    subtitles: withUrl(data.subtitles),
    tracks: withUrl(data.tracks || data.subtitles),
    intro: data.intro || { start: 0, end: 0 },
    outro: data.outro || { start: 0, end: 0 },
    iframe: data.iframe || "",
    storyboard: data.storyboard?.pages
      ? { ...data.storyboard, pages: data.storyboard.pages.map(toClientUrl) }
      : data.storyboard || null,
    thumbnail: data.thumbnail ? toClientUrl(data.thumbnail) : null,
    server: data.server || server,
    download: data.download || "",
    _provider: data._provider,
  };
};

// ─── Adapter ke bentuk kartu (AnimeGrid / HeroSection) ────────────────────────

const toCard = (anime: AnimeBasic) => ({
  title: anime.name,
  url: `/anime/${anime.id}`,
  image_url: anime.poster,
});
export { toCard as animeCard };

/** "Eps 12" dari jumlah episode yang sudah rilis; "N/A" = tidak ditampilkan. */
const episodeLabel = (anime: AnimeBasic) => {
  const count = anime.episodes?.sub || anime.episodes?.dub;
  return count ? `Eps ${count}` : "N/A";
};

export const homeTopAnime = (home: AnimeHomePage): TopAnime[] =>
  home.mostPopularAnimes.map((anime, i) => ({
    ...toCard(anime),
    rating: anime.rating || "N/A",
    rank: String(i + 1),
    episode: episodeLabel(anime),
  }));

export const fetchTopAnime = async () => homeTopAnime(await fetchAnimeHomePage());

export const fetchLatestAnime = async (page = 1) => {
  const result = await fetchCategoryAnimes("recently-updated", page);
  return {
    anime_list: result.animes.map(
      (anime): LatestAnime => ({
        ...toCard(anime),
        // Rilisan terbaru langsung membuka pemutar, bukan halaman detail.
        url: watchPath(anime.id, LATEST_EPISODE),
        episode: episodeLabel(anime),
        views: "N/A",
        duration: anime.duration || "N/A",
        rank: null,
      })
    ),
    current_page: result.currentPage,
    total_pages: result.totalPages,
  };
};

// Genre khusus dewasa tidak ditampilkan di menu.
const HIDDEN_GENRES = new Set(["hentai", "erotica"]);

/** Daftar genre anime (ikut di data beranda; `home` = data itu bila sudah ada). Gagal = error. */
export const fetchAnimeGenres = async (home?: AnimeHomePage): Promise<GenreOption[]> => {
  const { genres } = home?.genres.length ? home : unwrapData<Partial<AnimeHomePage>>(await apiRequest(`${HIANIME}/home`));
  return (genres ?? []).filter((g) => !HIDDEN_GENRES.has(g.url)).map((g) => ({ name: g.name, slug: g.url }));
};

/** Anime satu genre, 30 per halaman. Gagal = error. */
export const fetchGenreAnimes = async (slug: string, page = 1) => {
  const data = decodeEntities(
    unwrapData<CategoryResponse>(await apiRequest(`${HIANIME}/genre/${encodeURIComponent(slug)}?page=${page}`))
  );
  return { items: data.animes.map(toCard), totalPages: data.totalPages || 1 };
};

export type MovieSort = "popular" | "score" | "newest";

/** Film anime, 30 per halaman. Gagal memuat = error, supaya halaman bisa menawarkan coba lagi. */
export const fetchAnimeMovies = async (sort: MovieSort, page = 1) => {
  const data = unwrapData<CategoryResponse>(await apiRequest(`${HIANIME}/category/movie?sort=${sort}&page=${page}`));
  return { movies: data.animes.map(toCard), totalPages: data.totalPages || 1 };
};
