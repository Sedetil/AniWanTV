// ─── Progres baca — sama dengan aplikasi (lib/services/comic_progress_service.dart) ──
// Firestore: koleksi `comic_reading_progress`,
// dokumen `{uid}__{providerId}__{comicId}__{chapterId}` (disanitasi).
// comicId & chapterId memakai normalisasi yang sama dengan AppStateProvider.

import { collection, doc, getDoc, getDocs, query, setDoc, where } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { trackChapterRead } from "./missions";

const COLLECTION = "comic_reading_progress";
const LOCAL_PREFIX = "comic_progress_";

export type ComicProviderId = "komikindo" | "shinigami";

export interface ComicReadingProgress {
  userId: string;
  providerId: string;
  comicId: string;
  chapterId: string;
  chapterUrl?: string;
  lastReadPage: number; // 1-based
  totalPages: number;
  progressPercentage: number;
  lastReadAt: string;
  isCompleted: boolean;
  comicTitle?: string;
  chapterTitle?: string;
  comicImageUrl?: string;
}

/** AppStateProvider.normalizeComicSlug */
export const normalizeComicSlug = (raw?: string | null): string => {
  if (!raw || !raw.trim()) return "";
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/[^/]+/, "")
    .replace(/^\/komik\/|^komik\/|\/$/g, "")
    .replace(/^\/ch\/|^ch\//, "")
    .replace(/-chapter-.*$|-ch-.*$/, "")
    .trim();
};

/** AppStateProvider.normalizeChapterNum */
export const normalizeChapterNum = (raw?: string | null): string => {
  if (!raw || !raw.trim()) return "0";
  const match = raw.match(/(\d+(?:\.\d+)?)/);
  return match ? match[1] : raw.trim();
};

/** comic_details_screen.dart `_extractChapterNumber(title, url)` */
export const extractChapterNumber = (title: string, url: string): string => {
  const t = title.match(/chapter\s*(\d+(?:\.\d+)?)/i);
  if (t) return t[1];
  const u = url.match(/ch(?:apter)?[-_]?(\d+(?:\.\d+)?)/i);
  if (u) return u[1];
  const n = title.match(/(\d+(?:\.\d+)?)/);
  return n ? n[1] : "0";
};

/** ComicProgressService.buildKey */
export const buildKey = (userId: string, providerId: string, comicId: string, chapterId: string) => {
  const sanitize = (s: string) => s.trim().toLowerCase().replace(/[^a-zA-Z0-9_-]/g, "_");
  const safeUser = userId.trim() || "guest";
  const safeProvider = providerId.trim() ? sanitize(providerId) : "komikindo";
  return `${safeUser}__${safeProvider}__${sanitize(comicId)}__${sanitize(chapterId)}`;
};

const currentUserId = () => auth?.currentUser?.uid || "guest";

export interface SaveComicProgressInput {
  providerId: string;
  comicId: string;
  chapterId: string;
  chapterUrl?: string;
  lastReadPage: number;
  totalPages: number;
  comicTitle?: string;
  chapterTitle?: string;
  comicImageUrl?: string;
}

/** Simpan progres (lokal + Firestore bila login). */
export async function saveComicProgress(input: SaveComicProgressInput): Promise<ComicReadingProgress> {
  const userId = currentUserId();
  const total = Math.max(0, input.totalPages);
  const page = Math.min(Math.max(1, input.lastReadPage), total > 0 ? total : 1);
  const percentage = total > 0 ? Math.min(100, Math.max(0, (page / total) * 100)) : 0;

  const progress: ComicReadingProgress = {
    userId,
    providerId: input.providerId,
    comicId: input.comicId,
    chapterId: input.chapterId,
    ...(input.chapterUrl ? { chapterUrl: input.chapterUrl } : {}),
    lastReadPage: page,
    totalPages: total,
    progressPercentage: percentage,
    lastReadAt: new Date().toISOString(),
    isCompleted: total > 0 && page >= total,
    ...(input.comicTitle ? { comicTitle: input.comicTitle } : {}),
    ...(input.chapterTitle ? { chapterTitle: input.chapterTitle } : {}),
    ...(input.comicImageUrl ? { comicImageUrl: input.comicImageUrl } : {}),
  };

  const key = buildKey(userId, input.providerId, input.comicId, input.chapterId);
  try {
    localStorage.setItem(LOCAL_PREFIX + key, JSON.stringify(progress));
  } catch {
    // mode privat / penuh
  }

  if (userId !== "guest" && db) {
    try {
      await setDoc(doc(db, COLLECTION, key), progress, { merge: true });

      // Track untuk missions jika chapter completed
      if (progress.isCompleted) {
        trackChapterRead(input.chapterId).catch(() => {
          // Tracking failure tidak mempengaruhi simpan progress
        });
      }
    } catch {
      // offline: salinan lokal tetap ada
    }
  }
  return progress;
}

/** Progres satu chapter: lokal dulu, lalu Firestore (seperti app). */
export async function getComicProgress(
  providerId: string,
  comicId: string,
  chapterId: string
): Promise<ComicReadingProgress | null> {
  const userId = currentUserId();
  const key = buildKey(userId, providerId, comicId, chapterId);
  try {
    const raw = localStorage.getItem(LOCAL_PREFIX + key);
    if (raw) return JSON.parse(raw) as ComicReadingProgress;
  } catch {
    // lanjut ke Firestore
  }
  if (userId !== "guest" && db) {
    try {
      const snap = await getDoc(doc(db, COLLECTION, key));
      if (snap.exists()) return snap.data() as ComicReadingProgress;
    } catch {
      // abaikan
    }
  }
  return null;
}

/** Semua progres chapter satu komik (gabungan lokal + Firestore), key = chapterId. */
export async function getComicChapterProgress(
  providerId: string,
  comicId: string
): Promise<Record<string, ComicReadingProgress>> {
  const userId = currentUserId();
  const out: Record<string, ComicReadingProgress> = {};
  const prefix = LOCAL_PREFIX + buildKey(userId, providerId, comicId, "");
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k?.startsWith(prefix)) continue;
      const p = JSON.parse(localStorage.getItem(k) || "null") as ComicReadingProgress | null;
      if (p) out[p.chapterId] = p;
    }
  } catch {
    // abaikan
  }
  if (userId !== "guest" && db) {
    try {
      const snap = await getDocs(
        query(
          collection(db, COLLECTION),
          where("userId", "==", userId),
          where("providerId", "==", providerId),
          where("comicId", "==", comicId)
        )
      );
      snap.forEach((d) => {
        const p = d.data() as ComicReadingProgress;
        const local = out[p.chapterId];
        if (!local || new Date(p.lastReadAt) > new Date(local.lastReadAt)) out[p.chapterId] = p;
      });
    } catch {
      // abaikan
    }
  }
  return out;
}
