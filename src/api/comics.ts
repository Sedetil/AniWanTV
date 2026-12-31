// ─── Komik: backend AniWan /api/v2/comics/* ───────────────────────────────────
// Envelope backend: { success: boolean, data, error? }

import { ApiError, apiRequest, handleApiError } from "./client";
import type { GenreOption } from "./types";

export interface ComicBasic {
  title: string;
  url: string;
  image_url: string;
  rating?: string;
  rank?: string;
  episode?: string;
  views?: string;
  duration?: string;
}

export interface LatestComic extends ComicBasic {
  type: string;
  is_colored: boolean;
  is_hot: boolean;
  latest_chapter: string;
  chapter_url: string;
  update_time: string;
  rating?: string;
}

export interface PopularComic extends ComicBasic {
  author: string;
  rating: string;
  rank: string;
}

export interface ComicChapter {
  title: string;
  url: string;
  update_time: string;
}

export interface ComicDetails {
  title: string;
  image_url: string;
  rating: string;
  alternative_titles: string[];
  status: string;
  author: string;
  illustrator: string;
  demographic: string;
  type: string;
  genres: string[];
  themes?: string[];
  synopsis: string;
  chapters: ComicChapter[];
  related_comics: ComicBasic[];
  last_updated: string;
  /** Batas umur, hanya dari Server 1: "Semua Umur" atau "17+". */
  age_rating?: string | null;
  /** Tahun rilis, hanya dari Server 2. */
  release_year?: string | null;
}

export interface ChapterImage {
  url: string;
  alt: string;
}

export interface ChapterImages {
  title: string;
  description: string;
  images: ChapterImage[];
  navigation: {
    chapter_list?: string;
    next_chapter?: string;
    prev_chapter?: string;
  };
}

export interface PaginatedComicResponse {
  comic_list: LatestComic[];
  current_page: number;
  total_pages: number;
}

const COMICS = "/api/v2/comics";

interface Envelope<T> {
  success: boolean;
  data: T;
  error?: string;
}

async function getComics<T>(path: string, auth: "optional" | false = false): Promise<T> {
  const json = await apiRequest<Envelope<T>>(`${COMICS}${path}`, { auth });
  if (!json.success) throw new ApiError(json.error || "Gagal memuat komik", 200, json);
  return json.data;
}

/** `provider`: "komikindo" (Server 1, default) atau "shinigami" (Server 2). */
const providerQuery = (provider?: string) => (provider && provider !== "komikindo" ? `&provider=${provider}` : "");

export const fetchLatestComics = async (page = 1, provider?: string): Promise<PaginatedComicResponse> => {
  try {
    // Token opsional: backend menyembunyikan 6 komik terbaru untuk non-premium (sama dengan app).
    return await getComics<PaginatedComicResponse>(
      `/latest-comics?page=${page}${providerQuery(provider)}`,
      "optional"
    );
  } catch (error) {
    return { comic_list: [], current_page: page, total_pages: 0 };
  }
};

export const fetchPopularComics = async (provider?: string): Promise<PopularComic[]> => {
  try {
    return await getComics<PopularComic[]>(`/popular-comics?${providerQuery(provider).slice(1)}`);
  } catch (error) {
    return [];
  }
};

/** Detail komik. Gagal = error tanpa toast, untuk pemakaian di latar belakang. */
export const loadComicDetails = (url: string) =>
  getComics<ComicDetails>(`/comic-details?url=${encodeURIComponent(url)}`);

export const fetchComicDetails = async (url: string): Promise<ComicDetails> => {
  try {
    return await loadComicDetails(url);
  } catch (error) {
    return handleApiError(error);
  }
};

/** Token opsional: backend menghitung chapter yang dibaca untuk misi harian. */
export const fetchChapterImages = (chapterUrl: string): Promise<ChapterImages> =>
  getComics<ChapterImages>(`/chapter-images?proxy=1&url=${encodeURIComponent(chapterUrl)}`, "optional");

/** Pencarian: gagal → hasil kosong (tanpa toast), karena dipanggil saat mengetik. */
export const searchComics = async (query: string, provider?: string): Promise<ComicBasic[]> => {
  if (!query.trim()) return [];
  try {
    return await getComics<ComicBasic[]>(
      `/search-comics?query=${encodeURIComponent(query)}${providerQuery(provider)}`
    );
  } catch (error) {
    return [];
  }
};

/** Daftar genre komik menurut server yang dipilih. Gagal = error. */
export const fetchComicGenres = async (provider?: string): Promise<GenreOption[]> =>
  (await getComics<{ title: string; slug: string }[]>(`/genres?${providerQuery(provider).slice(1)}`)).map((g) => ({
    name: g.title,
    slug: g.slug,
  }));

/** Komik satu genre. Gagal = error. */
export const fetchGenreComics = async (slug: string, page = 1, provider?: string) => {
  const data = await getComics<PaginatedComicResponse>(
    `/genres/${encodeURIComponent(slug)}?page=${page}${providerQuery(provider)}`
  );
  return { items: data.comic_list, totalPages: data.total_pages || 1 };
};
