// ─── Bookmark per akun ────────────────────────────────────────────────────────
// Disimpan di akun lewat backend (/api/v2/bookmarks → Firestore
// users/{uid}/bookmarks), bukan di localStorage. Tamu tidak punya bookmark.
//
// Modul ini menyimpan salinan daftar bookmark akun yang sedang login. Perubahan
// langsung tampil (optimistic), lalu dikembalikan bila server menolak.

import { useSyncExternalStore } from "react";
import { ApiError, apiRequest, unwrapData } from "@/api/client";
import type { Bookmark } from "@/types/bookmark";

export type BookmarkStatus = "guest" | "loading" | "ready" | "error";

export interface BookmarkState {
  uid: string | null;
  status: BookmarkStatus;
  items: Bookmark[];
}

export type BookmarkInput = Pick<Bookmark, "id" | "title" | "type" | "category"> &
  Partial<Pick<Bookmark, "imageUrl" | "lastProgress">>;

/** Bookmark lama yang dulu disimpan di browser; dipindahkan ke akun saat login. */
const LEGACY_KEY = "aniwantv_bookmarks";
const LEGACY_APP_FAVORITES_PREFIX = "aniwantv_app_favorites_imported_";
const IMPORT_CHUNK = 500;

let state: BookmarkState = { uid: null, status: "guest", items: [] };
let generation = 0;
/** Progres yang datang saat daftar masih dimuat; diterapkan setelah siap. */
const pendingProgress = new Map<string, number>();
const listeners = new Set<() => void>();

const setState = (next: Partial<BookmarkState>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getSnapshot = () => state;

export const normalizeBookmarkId = (id: string) => id.trim().toLowerCase();
const endpoint = (id: string) => `/api/v2/bookmarks/${encodeURIComponent(normalizeBookmarkId(id))}`;

const sortItems = (items: Bookmark[]) =>
  [...items].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

/** Ganti satu item (atau hapus bila `next` null) tanpa menyentuh item lain. */
const putItem = (id: string, next: Bookmark | null) => {
  const rest = state.items.filter((b) => b.id !== id);
  setState({ items: next ? sortItems([next, ...rest]) : rest });
};

const findItem = (id: string) => state.items.find((b) => b.id === normalizeBookmarkId(id)) ?? null;

const requireAccount = () => {
  if (!state.uid) throw new ApiError("Masuk dulu untuk menyimpan bookmark.", 401);
  if (state.status !== "ready") throw new ApiError("Bookmark masih dimuat, coba lagi sebentar.", 409);
};

// ─── Sesi ────────────────────────────────────────────────────────────────────

const readLegacy = (): unknown[] | null => {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const removeLegacyKeys = () => {
  try {
    localStorage.removeItem(LEGACY_KEY);
    Object.keys(localStorage)
      .filter((k) => k.startsWith(LEGACY_APP_FAVORITES_PREFIX))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // mode privat
  }
};

/** Pindahkan bookmark lama dari browser ke akun, lalu hapus dari browser. */
const migrateLegacy = async () => {
  const legacy = readLegacy();
  if (legacy === null) {
    removeLegacyKeys();
    return;
  }
  for (let i = 0; i < legacy.length; i += IMPORT_CHUNK) {
    await apiRequest("/api/v2/bookmarks/import", {
      method: "POST",
      body: { items: legacy.slice(i, i + IMPORT_CHUNK) },
      auth: "required",
    });
  }
  // Baru dihapus setelah semua terkirim; bila gagal dicoba lagi saat login berikutnya.
  removeLegacyKeys();
};

const fetchBookmarks = async () =>
  unwrapData<Bookmark[]>(await apiRequest("/api/v2/bookmarks", { auth: "required" }));

/** Dipanggil AuthProvider setiap kali akun berganti (null = keluar). */
export const startBookmarkSession = async (uid: string | null, force = false) => {
  if (!force && state.uid === uid && state.status !== "error") return;
  const gen = ++generation;
  pendingProgress.clear();
  if (!uid) {
    setState({ uid: null, status: "guest", items: [] });
    return;
  }
  setState({ uid, status: "loading", items: [] });
  // Best-effort: kegagalan migrasi/sinkron tidak menghalangi daftar dimuat.
  await migrateLegacy().catch(() => undefined);
  await apiRequest("/api/v2/bookmarks/sync-app-favorites", { method: "POST", auth: "required" }).catch(
    () => undefined
  );
  try {
    const items = await fetchBookmarks();
    if (gen !== generation) return;
    setState({ status: "ready", items: sortItems(items) });
    const pending = [...pendingProgress];
    pendingProgress.clear();
    pending.forEach(([id, progress]) => recordBookmarkProgress(id, progress));
  } catch {
    if (gen === generation) setState({ status: "error" });
  }
};

export const reloadBookmarks = () => startBookmarkSession(state.uid, true);

// ─── Perubahan ───────────────────────────────────────────────────────────────

/** Tambah atau ubah bookmark. */
export const saveBookmark = async (input: BookmarkInput): Promise<Bookmark> => {
  requireAccount();
  const id = normalizeBookmarkId(input.id);
  const previous = findItem(id);
  putItem(id, {
    ...previous,
    ...input,
    id,
    imageUrl: input.imageUrl || previous?.imageUrl,
    lastProgress: input.lastProgress ?? previous?.lastProgress ?? 0,
    updatedAt: new Date().toISOString(),
  });
  try {
    const saved = unwrapData<Bookmark>(
      await apiRequest(endpoint(id), {
        method: "PUT",
        auth: "required",
        body: {
          title: input.title,
          type: input.type,
          category: input.category,
          imageUrl: input.imageUrl || previous?.imageUrl,
          lastProgress: input.lastProgress,
        },
      })
    );
    putItem(id, saved);
    return saved;
  } catch (error) {
    putItem(id, previous);
    throw error;
  }
};

export const removeBookmark = async (id: string) => {
  requireAccount();
  const key = normalizeBookmarkId(id);
  const previous = findItem(key);
  putItem(key, null);
  try {
    await apiRequest(endpoint(key), { method: "DELETE", auth: "required" });
  } catch (error) {
    putItem(key, previous);
    throw error;
  }
};

export const setBookmarkCategory = async (id: string, category: Bookmark["category"]) => {
  requireAccount();
  const key = normalizeBookmarkId(id);
  const previous = findItem(key);
  if (!previous) throw new ApiError("Bookmark tidak ditemukan.", 404);
  putItem(key, { ...previous, category, updatedAt: new Date().toISOString() });
  try {
    putItem(key, unwrapData<Bookmark>(await apiRequest(endpoint(key), { method: "PATCH", auth: "required", body: { category } })));
  } catch (error) {
    putItem(key, previous);
    throw error;
  }
};

/**
 * Catat episode/chapter terakhir untuk judul yang SUDAH di-bookmark.
 * Judul yang tidak di-bookmark diabaikan (riwayat ada di "Lanjutkan").
 */
export const recordBookmarkProgress = (id: string, progress: number) => {
  if (!Number.isFinite(progress) || progress <= 0) return;
  const key = normalizeBookmarkId(id);
  if (state.status === "loading") {
    pendingProgress.set(key, progress);
    return;
  }
  if (state.status !== "ready") return;
  const previous = findItem(key);
  if (!previous || previous.lastProgress === progress) return;
  const category =
    previous.category === "Ingin Ditonton"
      ? "Sedang Ditonton"
      : previous.category === "Ingin Dibaca"
        ? "Sedang Dibaca"
        : previous.category;
  putItem(key, { ...previous, lastProgress: progress, category, updatedAt: new Date().toISOString() });
  void apiRequest(`${endpoint(key)}/progress`, { method: "POST", auth: "required", body: { progress } })
    .then((json) => {
      const saved = unwrapData<Bookmark | null>(json);
      if (state.uid && saved) putItem(key, saved);
    })
    .catch(() => {
      if (findItem(key)?.lastProgress === progress) putItem(key, previous);
    });
};

/** Pesan galat untuk toast. */
export const bookmarkErrorMessage = (error: unknown) => {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Masuk dulu untuk menyimpan bookmark.";
    return error.message;
  }
  return "Gagal menyimpan bookmark. Periksa koneksi lalu coba lagi.";
};

// ─── Hook ────────────────────────────────────────────────────────────────────

export const useBookmarkState = () => useSyncExternalStore(subscribe, getSnapshot);

export const useBookmark = (id: string | undefined) => {
  const { items } = useBookmarkState();
  if (!id) return null;
  const key = normalizeBookmarkId(id);
  return items.find((b) => b.id === key) ?? null;
};
