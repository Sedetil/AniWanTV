// ─── Progres nonton — sama dengan aplikasi (lib/services/watch_history_service.dart) ──
// Firestore: koleksi `watch_history`, dokumen `{uid}_{episodeId}`.
// Lokal dulu (localStorage), lalu Firestore bila login, sehingga progres
// HP ↔ web saling melanjutkan.

import { doc, getDoc, serverTimestamp, setDoc, type Timestamp } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

const COLLECTION = "watch_history";
const LOCAL_PREFIX = "watch_history_";

export interface WatchProgress {
  episodeId: string;
  lastPosition: number; // detik
  duration: number; // detik
  progress: number; // 0-100
  completed: boolean; // progress >= 90
  lastWatchedAt: string;
  animeId?: string;
  title?: string;
  episodeNumber?: string;
  episodeTitle?: string;
  imageUrl?: string;
}

export interface SaveWatchProgressInput {
  episodeId: string;
  lastPosition: number;
  duration: number;
  animeId?: string;
  animeTitle?: string;
  episodeNumber?: string;
  episodeTitle?: string;
  imageUrl?: string;
}

const readLocal = (episodeId: string): WatchProgress | null => {
  try {
    const raw = localStorage.getItem(LOCAL_PREFIX + episodeId);
    return raw ? (JSON.parse(raw) as WatchProgress) : null;
  } catch {
    return null;
  }
};

/** Simpan progres (lokal + Firestore bila login). Kegagalan sinkron tidak dilempar. */
export async function saveWatchProgress(input: SaveWatchProgressInput): Promise<void> {
  const lastPosition = Math.floor(input.lastPosition);
  const duration = Math.floor(input.duration);
  const progress = duration > 0 ? Math.min(100, Math.max(0, (lastPosition / duration) * 100)) : 0;

  const data: WatchProgress = {
    episodeId: input.episodeId,
    lastPosition,
    duration,
    progress,
    completed: progress >= 90,
    lastWatchedAt: new Date().toISOString(),
    ...(input.animeId ? { animeId: input.animeId } : {}),
    ...(input.animeTitle ? { title: input.animeTitle } : {}),
    ...(input.episodeNumber ? { episodeNumber: input.episodeNumber } : {}),
    ...(input.episodeTitle ? { episodeTitle: input.episodeTitle } : {}),
    ...(input.imageUrl ? { imageUrl: input.imageUrl } : {}),
  };

  try {
    localStorage.setItem(LOCAL_PREFIX + input.episodeId, JSON.stringify(data));
  } catch {
    // localStorage penuh / mode privat: tetap coba Firestore.
  }

  const user = auth?.currentUser;
  if (!user || !db) return;
  try {
    await setDoc(
      doc(db, COLLECTION, `${user.uid}_${input.episodeId}`),
      { ...data, userId: user.uid, lastWatchedAt: serverTimestamp() },
      { merge: true }
    );
  } catch {
    // Offline / ditolak: salinan lokal tetap ada.
  }
}

/** Progres satu episode: Firestore bila login (sumber utama), selain itu lokal. */
export async function getWatchProgress(episodeId: string): Promise<WatchProgress | null> {
  const user = auth?.currentUser;
  if (user && db) {
    try {
      const snap = await getDoc(doc(db, COLLECTION, `${user.uid}_${episodeId}`));
      if (snap.exists()) {
        const d = snap.data();
        const ts = d.lastWatchedAt as Timestamp | undefined;
        return {
          ...(d as WatchProgress),
          lastPosition: Number(d.lastPosition) || 0,
          duration: Number(d.duration) || 0,
          progress: Number(d.progress) || 0,
          completed: Boolean(d.completed),
          lastWatchedAt: ts?.toDate ? ts.toDate().toISOString() : String(d.lastWatchedAt ?? ""),
        };
      }
    } catch {
      // Jatuh ke salinan lokal.
    }
  }
  return readLocal(episodeId);
}
