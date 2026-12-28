// ─── Profil publik pengguna lain ──────────────────────────────────────────────
// Sama dengan aplikasi (account_inspector_screen.dart): dibaca langsung dari
// Firestore. Rules: users/{uid} untuk yang login; history & favorites publik.

import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  where,
  type Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firestore";
import { comicSlugFromUrl } from "@/lib/comicRoutes";
import { isPremiumActive, premiumExpiryOf } from "@/lib/premium";
import { safePhotoUrl } from "@/lib/safePhotoUrl";

/** `url` favorit aplikasi → ID route web (/anime/:id, /comic/:slug). */
const toBookmarkId = (url: string, type: string): string => {
  const raw = url.trim();
  if (!raw) return "";
  if (type === "comic") return comicSlugFromUrl(raw).trim().toLowerCase();
  // Anime: aplikasi menyimpan animeId backend; bila berupa URL/path ambil segmen terakhir.
  const id = raw.replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, "").replace(/\/+$/, "");
  return (id.split("/").pop() || "").trim().toLowerCase();
};

export interface PublicProfile {
  uid: string;
  username: string;
  photoUrl: string | null;
  coverUrl: string | null;
  isPremium: boolean;
  premiumUntil: Date | null;
  role: string;
  joinedAt: Date | null;
}

export interface PublicProfileStats {
  watching: number;
  reading: number;
  favorites: number;
}

export interface PublicFavorite {
  key: string;
  id: string;
  type: "anime" | "comic";
  title: string;
  image: string | null;
  href: string;
  status: string;
}

const requireDb = () => {
  if (!db) throw new Error("Firebase belum dikonfigurasi");
  return db;
};

const toDate = (value: unknown): Date | null => {
  if (!value) return null;
  if (typeof (value as Timestamp).toDate === "function") return (value as Timestamp).toDate();
  const d = new Date(value as string);
  return Number.isNaN(d.getTime()) ? null : d;
};

export async function fetchPublicProfile(uid: string): Promise<PublicProfile | null> {
  const snap = await getDoc(doc(requireDb(), "users", uid));
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    uid,
    // Kosong = akun lama yang namanya belum terisi; halaman memakai nama dari chat.
    username: typeof d.username === "string" ? d.username.trim() : "",
    photoUrl: safePhotoUrl(d.photo_url),
    coverUrl: safePhotoUrl(d.cover_url),
    isPremium: isPremiumActive(d),
    premiumUntil: isPremiumActive(d) ? premiumExpiryOf(d) : null,
    role: (d.role as string) || "",
    joinedAt: toDate(d.created_at),
  };
}

/** Jumlah tontonan/bacaan (users/{uid}/history) dan favorit, tanpa mengunduh dokumennya. */
export async function fetchPublicProfileStats(uid: string): Promise<PublicProfileStats> {
  const store = requireDb();
  const history = collection(store, "users", uid, "history");
  const [watching, reading, favorites] = await Promise.all([
    getCountFromServer(query(history, where("type", "==", "anime"))),
    getCountFromServer(query(history, where("type", "==", "comic"))),
    getCountFromServer(collection(store, "users", uid, "favorites")),
  ]);
  return {
    watching: watching.data().count,
    reading: reading.data().count,
    favorites: favorites.data().count,
  };
}

const normalizeStatus = (raw: unknown): string => {
  const s = String(raw ?? "").toLowerCase();
  if (/finished|ended|tamat|completed/.test(s)) return "Tamat";
  if (/airing|ongoing|berjalan/.test(s)) return "Ongoing";
  return "";
};

/** 15 favorit terbaru (sama dengan aplikasi). */
export async function fetchPublicFavorites(uid: string): Promise<PublicFavorite[]> {
  const snap = await getDocs(
    query(collection(requireDb(), "users", uid, "favorites"), orderBy("added_at", "desc"), limit(15))
  );
  const list: PublicFavorite[] = [];
  snap.forEach((d) => {
    const x = d.data() as Record<string, unknown>;
    const type = x.type === "comic" ? "comic" : "anime";
    const id = toBookmarkId(String(x.url ?? ""), type);
    const title = String(x.name ?? x.title ?? "").trim();
    if (!id || !title) return;
    const poster = String(x.poster ?? "").trim();
    list.push({
      key: d.id,
      id,
      type,
      title,
      image: poster && poster !== "N/A" ? poster : null,
      href: type === "comic" ? `/comic/${encodeURIComponent(id)}` : `/anime/${encodeURIComponent(id)}`,
      status: normalizeStatus(x.status),
    });
  });
  return list;
}

export const publicProfilePath = (uid: string) => `/u/${encodeURIComponent(uid)}`;
