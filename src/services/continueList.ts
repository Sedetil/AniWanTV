// ─── "Lanjutkan" lintas perangkat (backend /api/v2/continue) ──────────────────
// Backend menggabungkan progres tonton (watch_history) & baca
// (comic_reading_progress) yang ditulis web maupun aplikasi: satu kartu per judul.

import { apiRequest } from "@/api/client";
import { chapterPath, comicPath } from "@/lib/comicRoutes";
import { watchPath } from "@/lib/routes";

export interface ContinueItem {
  type: "anime" | "comic";
  key: string;
  title: string;
  image: string;
  subtitle: string;
  progress: number; // 0-100
  completed: boolean;
  updatedAt: string;
  anime?: { animeId: string; episodeId: string; episodeNumber: string; lastPosition: number; duration: number };
  comic?: {
    providerId: string;
    comicId: string;
    chapterId: string;
    chapterUrl: string;
    lastReadPage: number;
    totalPages: number;
  };
}

export async function getContinueList(limit = 20): Promise<ContinueItem[]> {
  const res = await apiRequest<{ success: boolean; items?: ContinueItem[] }>(`/api/v2/continue?limit=${limit}`, {
    auth: "required",
  });
  if (!res.success) throw new Error("Gagal memuat daftar Lanjutkan");
  return res.items ?? [];
}

/**
 * Tujuan kartu. Belum selesai → lanjut di episode/chapter itu (halaman nonton & baca
 * memulihkan posisi sendiri). Sudah selesai → halaman detail untuk memilih berikutnya.
 */
export function continueHref(item: ContinueItem): string {
  if (item.anime) {
    const { animeId, episodeId } = item.anime;
    return item.completed ? `/anime/${encodeURIComponent(animeId)}` : watchPath(animeId, episodeId);
  }
  if (item.comic) {
    const { chapterUrl, comicId } = item.comic;
    return !item.completed && chapterUrl ? chapterPath(chapterUrl) : comicPath(comicId);
  }
  return "/";
}

/** "12:05 tersisa" untuk anime; "Hal. 5/20" untuk komik. */
export function continueDetail(item: ContinueItem): string {
  if (item.completed) return "Selesai";
  if (item.anime && item.anime.duration > 0) {
    const left = Math.max(0, Math.round(item.anime.duration - item.anime.lastPosition));
    const m = Math.floor(left / 60);
    const s = String(left % 60).padStart(2, "0");
    return `${m}:${s} tersisa`;
  }
  if (item.comic && item.comic.totalPages > 0) return `Hal. ${item.comic.lastReadPage}/${item.comic.totalPages}`;
  return `${item.progress}%`;
}
