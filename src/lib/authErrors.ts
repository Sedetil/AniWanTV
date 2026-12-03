export class EmailNotVerifiedError extends Error {
  constructor(public readonly email: string) {
    super("Email belum diverifikasi. Cek inbox (atau folder spam) lalu klik tautan verifikasi.");
    this.name = "EmailNotVerifiedError";
  }
}

/** Pesan error Firebase Auth dalam Bahasa Indonesia. */
export const describeAuthError = (error: unknown): string => {
  if (error instanceof EmailNotVerifiedError) return error.message;
  const code = (error as { code?: string })?.code || "";
  const messages: Record<string, string> = {
    "auth/invalid-credential": "Email atau password salah.",
    "auth/wrong-password": "Email atau password salah.",
    "auth/user-not-found": "Akun tidak ditemukan.",
    "auth/invalid-email": "Format email tidak valid.",
    "auth/email-already-in-use": "Email sudah terdaftar. Silakan masuk.",
    "auth/weak-password": "Password minimal 6 karakter.",
    "auth/too-many-requests": "Terlalu banyak percobaan. Coba lagi nanti.",
    "auth/popup-closed-by-user": "Jendela login ditutup sebelum selesai.",
    "auth/popup-blocked": "Popup diblokir browser. Izinkan popup lalu coba lagi.",
    "auth/unauthorized-domain": "Domain web ini belum diizinkan di Firebase Console.",
    "auth/network-request-failed": "Koneksi bermasalah. Coba lagi.",
  };
  return messages[code] || (error instanceof Error ? error.message : "Gagal masuk.");
};
