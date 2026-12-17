// ─── Akun & tiket: backend AniWan /api/v2/auth/*, /api/v2/tickets/* ──────────
// Aturan sama dengan aplikasi mobile:
// - Episode <= freeEpisodesLimit gratis.
// - Selebihnya: premium, atau buka 24 jam dengan 1 tiket.
// Tiket bertambah lewat iklan berhadiah di aplikasi (tidak tersedia di web).

import { apiRequest } from "./client";

export interface TicketUnlock {
  episodeId: string;
  animeId: string;
  episodeNumber: number;
  expiresAt: string;
}

export interface TicketStatus {
  success: boolean;
  tickets: number;
  freeEpisodesLimit: number;
  isPremium: boolean;
  isGuest: boolean;
  activeUnlocks: TicketUnlock[];
}

export interface UnlockResult {
  success: boolean;
  isFree?: boolean;
  isPremium?: boolean;
  alreadyUnlocked?: boolean;
  remainingTickets?: number;
  expiresAt?: string;
  code?: "INSUFFICIENT_TICKETS" | string;
  message?: string;
}

/** Status tiket. Tanpa login backend mengembalikan profil tamu (isGuest: true). */
export const fetchTicketStatus = (animeId?: string) =>
  apiRequest<TicketStatus>(
    `/api/v2/tickets/status${animeId ? `?animeId=${encodeURIComponent(animeId)}` : ""}`,
    { auth: "optional" }
  );

/** Buka episode terkunci selama 24 jam dengan 1 tiket. Wajib login. */
export const unlockEpisode = (params: { animeId: string; episodeId: string; episodeNumber: number }) =>
  apiRequest<UnlockResult>("/api/v2/tickets/unlock", {
    method: "POST",
    body: params,
    auth: "required",
  });

/** Sinkronkan profil pengguna ke database backend (dipanggil setelah login). */
export const syncCurrentUser = () =>
  apiRequest("/api/v2/auth/sync", { method: "POST", auth: "required" });

/** Kirim email verifikasi lewat backend (template & SMTP milik AniWan). */
export const sendVerificationEmail = (email: string, username?: string) =>
  apiRequest<{ success: boolean; message?: string }>("/api/v2/auth/send-verification", {
    method: "POST",
    body: { email, username: username || "Rekan AniWan" },
  });

/** Kirim email reset password lewat backend (sama dengan app: forgot_password_screen). */
export const sendPasswordResetEmail = (email: string) =>
  apiRequest<{ success: boolean; message?: string }>("/api/v2/auth/send-password-reset", {
    method: "POST",
    body: { email },
  });

/** Ubah profil (username, photo_url, cover_url) — sama dengan FirestoreService.updateUserProfile. */
export const updateUserProfile = (data: { username?: string; photo_url?: string; cover_url?: string }) =>
  apiRequest("/api/v2/auth/profile", { method: "PATCH", body: data, auth: "required" });

/** Unggah foto profil / sampul ke backend; profil langsung diperbarui. Mengembalikan URL-nya. */
export const uploadProfilePhoto = async (kind: "photo" | "cover", image: Blob) => {
  const form = new FormData();
  form.append("kind", kind);
  form.append("file", image, `${kind}.jpg`);
  const res = await apiRequest<{ success: boolean; data?: { url?: string } }>("/api/v2/auth/profile/photo", {
    method: "POST",
    body: form,
    auth: "required",
  });
  if (!res.data?.url) throw new Error("Respons unggah foto tidak lengkap");
  return res.data.url;
};

/** Status online untuk dashboard admin (HeartbeatService app: tiap 60 detik). */
export const sendHeartbeat = () =>
  apiRequest("/api/v2/auth/heartbeat", { method: "POST", auth: "required" });

/** Tandai offline (saat keluar / tab ditutup). */
export const sendOffline = () =>
  apiRequest("/api/v2/auth/offline", { method: "POST", auth: "required", keepalive: true });
