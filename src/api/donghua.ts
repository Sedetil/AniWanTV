// ─── Donghua: backend AniWan ──────────────────────────────────────────────────
// Donghua memakai kontrak JSON yang sama dengan anime. Detail, episode, server
// dan sumber video lewat /api/v2/hianime/* dengan ID berprefix "donghua-"
// (halaman /anime/:id dan /watch/:id yang sama). Daftar donghua:
//   GET /api/v2/animexin/home            → bentuk AnimeHomePage
//   GET /api/v2/animexin/search?q=&page= → bentuk SearchResponse
//   GET /api/v2/animexin/category/<recently-updated|most-popular>?page= → bentuk CategoryResponse

import { apiRequest, decodeEntities, unwrapData } from "./client";
import type { AnimeBasic, AnimeHomePage, CategoryResponse, SearchResponse } from "./types";

const DONGHUA_PATH = "/api/v2/animexin";

export const isDonghuaId = (animeId: string) => animeId.startsWith("donghua-");

const emptyHome = (): AnimeHomePage => ({
  genres: [],
  latestEpisodeAnimes: [],
  spotlightAnimes: [],
  top10Animes: { today: [], week: [], month: [] },
  topAiringAnimes: [],
  topUpcomingAnimes: [],
  trendingAnimes: [],
  mostPopularAnimes: [],
  mostFavoriteAnimes: [],
  latestCompletedAnimes: [],
  _provider: "",
});

/** Beranda donghua. Gagal → daftar kosong (tanpa toast). */
export const fetchDonghuaHome = async (): Promise<AnimeHomePage> => {
  try {
    return { ...emptyHome(), ...decodeEntities(unwrapData<Partial<AnimeHomePage>>(await apiRequest(`${DONGHUA_PATH}/home`))) };
  } catch {
    return emptyHome();
  }
};

export type DonghuaCategory = "recently-updated" | "most-popular";

/** Daftar donghua berhalaman (30 seri per halaman). Gagal → kosong. */
export const fetchDonghuaCategory = async (category: DonghuaCategory, page = 1): Promise<CategoryResponse> => {
  const empty: CategoryResponse = { animes: [], currentPage: page, totalPages: 0, hasNextPage: false };
  try {
    const params = new URLSearchParams({ page: String(page) });
    return {
      ...empty,
      ...decodeEntities(unwrapData<Partial<CategoryResponse>>(await apiRequest(`${DONGHUA_PATH}/category/${category}?${params}`))),
    };
  } catch {
    return empty;
  }
};

/** Pencarian donghua. Gagal → kosong (dipakai bersama pencarian anime & komik). */
export const searchDonghua = async (query: string, page = 1): Promise<SearchResponse> => {
  const empty: SearchResponse = { animes: [], mostPopularAnimes: [], currentPage: page, totalPages: 0, hasNextPage: false };
  const q = query.trim();
  if (!q) return empty;
  try {
    const params = new URLSearchParams({ q, page: String(page) });
    return { ...empty, ...decodeEntities(unwrapData<Partial<SearchResponse>>(await apiRequest(`${DONGHUA_PATH}/search?${params}`))) };
  } catch {
    return empty;
  }
};

/** AnimeBasic → bentuk kartu AnimeGrid (sama dengan kartu anime). */
export const donghuaToCard = (anime: AnimeBasic) => ({
  title: anime.name,
  url: `/anime/${anime.id}`,
  image_url: anime.poster,
  rating: anime.rating || "N/A",
  rank: "N/A",
  episode: anime.episodes?.sub ? `Eps ${anime.episodes.sub}` : "N/A",
  views: "N/A",
  duration: anime.duration && anime.duration !== "Unknown" ? anime.duration : "N/A",
  type: anime.type,
});
