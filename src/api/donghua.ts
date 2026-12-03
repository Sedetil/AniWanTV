// ─── Donghua: API lama (Railway) /animexin/* ──────────────────────────────────
// Backend AniWan belum punya Donghua, jadi bagian ini tetap memakai API lama
// (VITE_LEGACY_API_BASE_URL). Envelope: { success, data: { <key>: ... }, error? }

import { ApiError, apiRequest, handleApiError, LEGACY_API_BASE_URL } from "./client";

export interface AnimexinBasic {
  title: string;
  url: string;
  image: string;
  type?: string;
  episode?: string;
  status?: string;
  genre?: string;
  subtitle?: string;
  rating?: string;
  rank?: string;
  views?: string;
  duration?: string;
}

export interface AnimexinPopularToday extends AnimexinBasic {
  type: string;
  episode: string;
  rating?: string;
}

export interface AnimexinLatestRelease extends AnimexinBasic {
  type: string;
  episode: string;
}

export interface AnimexinRecommendation extends AnimexinBasic {
  status: string;
  genre: string;
  rating?: string;
}

export interface AnimexinEpisode {
  number: string;
  title: string;
  subtitle: string;
  release_date: string;
  url: string;
}

export interface AnimexinSeriesDetails {
  title: string;
  series_url: string;
  alternate_title: string;
  image: string;
  status: string;
  network: string;
  network_url: string;
  studio: string;
  studio_url: string;
  released: string;
  duration: string;
  country: string;
  country_url: string;
  rating: string;
  type: string;
  fansub: string;
  posted_by: string;
  released_on: string;
  updated_on: string;
  genres: string[];
  synopsis: { english: string; indonesia: string };
  episodes: AnimexinEpisode[];
  recommended_series: AnimexinBasic[];
}

export interface AnimexinStreamingServer {
  server_name: string;
  url: string;
}

export interface AnimexinEpisodeDetails {
  series_title: string;
  series_url: string;
  episode: {
    number: string;
    title: string;
    url: string;
    subtitle: string;
    release_date: string;
  };
  streaming_servers: AnimexinStreamingServer[];
  posted_by: string;
  released_on: string;
  updated_on: string;
  recommended_series: AnimexinBasic[];
}

/** GET /animexin{path} lalu ambil `data[key]`. Error → toast + throw. */
async function getAnimexin<T>(path: string, key: string): Promise<T> {
  try {
    const json = await apiRequest<{ success: boolean; data: Record<string, T>; error?: string }>(
      `/animexin${path}`,
      { baseUrl: LEGACY_API_BASE_URL }
    );
    if (!json.success) throw new ApiError(json.error || "Gagal memuat donghua", 200, json);
    return json.data[key];
  } catch (error) {
    return handleApiError(error);
  }
}

export const fetchAnimexinPopularToday = () =>
  getAnimexin<AnimexinPopularToday[]>("/popular-today", "popular_today");

export const fetchAnimexinLatestRelease = () =>
  getAnimexin<AnimexinLatestRelease[]>("/latest-release", "latest_release");

export const fetchAnimexinRecommendation = () =>
  getAnimexin<AnimexinRecommendation[]>("/recommendation", "recommendation");

export const fetchAnimexinSeriesDetails = (url: string) =>
  getAnimexin<AnimexinSeriesDetails>(`/series/${encodeURIComponent(url)}`, "series_details");

export const fetchAnimexinEpisodeDetails = (url: string) =>
  getAnimexin<AnimexinEpisodeDetails>(`/episode/${encodeURIComponent(url)}`, "episode_details");

/** Pencarian: gagal → hasil kosong (tanpa toast), karena dipanggil saat mengetik. */
export const searchDonghua = async (query: string): Promise<AnimexinBasic[]> => {
  if (!query.trim()) return [];
  try {
    const json = await apiRequest<{ success: boolean; data: { search_results?: AnimexinBasic[] } }>(
      `/animexin/search?query=${encodeURIComponent(query)}`,
      { baseUrl: LEGACY_API_BASE_URL }
    );
    return json.success ? json.data.search_results ?? [] : [];
  } catch (error) {
    return [];
  }
};
