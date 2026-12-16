// ─── Favorit aplikasi → Bookmark web (satu arah) ─────────────────────────────
// Aplikasi menyimpan favorit di Firestore `users/{uid}/favorites`
// (lib/providers/app_state_provider.dart `_syncFavoriteToFirestore`), berisi
// { name, poster, url, type: "anime" | "comic", status, added_at }.
// Web hanya MEMBACA lalu memasukkannya ke bookmark lokal berkategori "Favorit".
//
// Aturan penggabungan (tidak pernah menimpa pilihan user di web):
//  - Favorit baru dari aplikasi → ditambahkan sebagai "Favorit".
//  - Sudah ada di bookmark web → dibiarkan (kategori/progres web dipertahankan).
//  - Pernah diimpor lalu dihapus user di web → tidak dimasukkan lagi.
//  - Pernah diimpor lalu dihapus dari favorit di aplikasi → ikut dihapus di web,
//    tapi hanya bila kategorinya masih "Favorit" (belum diubah user di web).

import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { comicSlugFromUrl } from "@/lib/comicRoutes";
import {
  addBookmark,
  getBookmark,
  removeBookmark,
} from "@/utils/bookmarkUtils";

/** Event yang dikirim setelah bookmark lokal berubah karena sinkronisasi. */
export const BOOKMARKS_CHANGED_EVENT = "aniwantv:bookmarks-changed";

const importedKey = (uid: string) => `aniwantv_app_favorites_imported_${uid}`;

const readImported = (uid: string): Set<string> => {
  try {
    return new Set(
      JSON.parse(localStorage.getItem(importedKey(uid)) || "[]") as string[],
    );
  } catch {
    return new Set();
  }
};

const writeImported = (uid: string, ids: Set<string>) => {
  try {
    localStorage.setItem(importedKey(uid), JSON.stringify([...ids]));
  } catch {
    // mode privat / penyimpanan penuh
  }
};

export interface AppFavorite {
  id: string; // ID bookmark web
  type: "anime" | "komik";
  title: string;
  imageUrl?: string;
}

/** `url` di aplikasi → ID bookmark web (sama dengan route /anime/:id dan /comic/:slug). */
export const toBookmarkId = (url: string, type: string): string => {
  const raw = url.trim();
  if (!raw) return "";
  if (type === "comic") return comicSlugFromUrl(raw).trim().toLowerCase();
  // Anime: aplikasi menyimpan animeId backend (mis. "one-piece-odmau").
  // Jaga-jaga bila berupa URL/path: ambil segmen terakhir.
  const id = raw
    .replace(/^https?:\/\/[^/]+/, "")
    .replace(/\?.*$/, "")
    .replace(/\/+$/, "");
  return (id.split("/").pop() || "").trim().toLowerCase();
};

const fetchAppFavorites = async (uid: string): Promise<AppFavorite[]> => {
  if (!db) return [];
  const snap = await getDocs(collection(db, "users", uid, "favorites"));
  const list: AppFavorite[] = [];
  snap.forEach((d) => {
    const x = d.data() as Record<string, unknown>;
    const type = x.type === "comic" ? "comic" : "anime";
    const id = toBookmarkId(String(x.url ?? ""), type);
    const title = String(x.name ?? x.title ?? "").trim();
    if (!id || !title) return;
    const poster = String(x.poster ?? "").trim();
    list.push({
      id,
      type: type === "comic" ? "komik" : "anime",
      title,
      imageUrl: poster && poster !== "N/A" ? poster : undefined,
    });
  });
  return list;
};

let running: { uid: string; promise: Promise<number> } | null = null;

/**
 * Tarik favorit aplikasi milik `uid` ke bookmark web.
 * Mengembalikan jumlah bookmark yang berubah (ditambah/dihapus).
 */
export const syncAppFavorites = (uid: string): Promise<number> => {
  if (!uid) return Promise.resolve(0);
  if (running && running.uid === uid) return running.promise;
  const promise = fetchAppFavorites(uid)
    .then((remote) => mergeAppFavorites(uid, remote))
    .finally(() => {
      if (running?.promise === promise) running = null;
    });
  running = { uid, promise };
  return promise;
};

/** Gabungkan daftar favorit aplikasi ke bookmark lokal. Mengembalikan jumlah perubahan. */
export const mergeAppFavorites = (
  uid: string,
  remote: AppFavorite[],
): number => {
  const imported = readImported(uid);
  const remoteIds = new Set(remote.map((f) => f.id));
  let changed = 0;

  for (const fav of remote) {
    if (imported.has(fav.id)) continue; // sudah pernah diimpor (mungkin sengaja dihapus di web)
    imported.add(fav.id);
    if (getBookmark(fav.id)) continue; // sudah ada di web: hormati kategori user
    addBookmark({ ...fav, lastProgress: 0, category: "Favorit" });
    changed++;
  }

  // Dihapus dari favorit di aplikasi → lepas juga di web bila masih "Favorit".
  for (const id of [...imported]) {
    if (remoteIds.has(id)) continue;
    imported.delete(id);
    if (getBookmark(id)?.category === "Favorit") {
      removeBookmark(id);
      changed++;
    }
  }

  writeImported(uid, imported);
  if (changed > 0) window.dispatchEvent(new Event(BOOKMARKS_CHANGED_EVENT));
  return changed;
};
