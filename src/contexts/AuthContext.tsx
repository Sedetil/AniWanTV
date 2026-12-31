// ─── Status login (Firebase Auth) ─────────────────────────────────────────────
// Disamakan dengan aplikasi Android:
// - login_screen.dart  : Google langsung diterima; email wajib terverifikasi bila
//                        akun dibuat setelah 11 Maret 2026.
// - register_screen.dart: username = bagian email sebelum "@"; simpan lewat
//                        /auth/sync + PATCH /auth/profile; kirim email verifikasi.
// - forgot_password_screen.dart: reset password lewat backend.
// - FirestoreService.getUser: username, foto, premium dari Firestore users/{uid}.
// - HeartbeatService: /auth/heartbeat tiap 60 detik, /auth/offline saat keluar.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Auth, User } from "firebase/auth";
import { useQueryClient } from "@tanstack/react-query";
import { isFirebaseConfigured } from "@/lib/firebase";
import { onFirstInput } from "@/lib/firstInput";
import {
  fetchTicketStatus,
  sendHeartbeat,
  sendOffline,
  sendPasswordResetEmail,
  sendVerificationEmail,
  setAuthTokenProvider,
  syncCurrentUser,
  updateUserProfile,
} from "@/api/animeApi";
import { EmailNotVerifiedError, describeAuthError } from "@/lib/authErrors";
import { startBookmarkSession } from "@/services/bookmarks";
import { toast } from "sonner";
import { isPremiumActive } from "@/lib/premium";

/** Halaman tujuan setelah login Google mode redirect (state router hilang saat pindah halaman). */
export const LOGIN_REDIRECT_KEY = "aniwan.loginRedirect";

/** Popup tidak bisa dibuka (diblokir / browser dalam aplikasi) → pakai redirect. */
const POPUP_UNAVAILABLE = new Set([
  "auth/popup-blocked",
  "auth/operation-not-supported-in-this-environment",
]);

/** Query yang isinya berbeda per akun; dibuang setiap kali akun berganti. */
const USER_SCOPED_QUERIES = new Set([
  "cosmeticsMe",
  "tickets",
  "episodeSources",
  "watchProgress",
  "comicProgress",
  // Backend menyembunyikan 6 komik terbaru untuk non-premium.
  "latestComics",
  // Check-in & misi harian.
  "checkinStatus",
  "missionsStatus",
  "blocks",
]);

// Sisa cache lama check-in/misi di localStorage (dulu tidak dipisah per akun).
try {
  localStorage.removeItem("checkin_status_cache");
  localStorage.removeItem("missions_status_cache");
} catch {
  // mode privat
}

/** Akun sebelum fitur verifikasi email dirilis boleh login tanpa verifikasi. */
const VERIFICATION_CUTOFF = new Date(2026, 2, 11);
/** Batas menunggu data akun saat login, agar tombol tidak berputar selamanya. */
const SESSION_WAIT_MS = 8_000;
const HEARTBEAT_INTERVAL_MS = 60_000;

/** Profil dari Firestore users/{uid} (sama dengan yang dibaca app). */
export interface UserProfile {
  username: string;
  photoUrl: string | null;
  coverUrl: string | null;
  isPremium: boolean;
}

export interface ProfileChanges {
  username?: string;
  photoUrl?: string;
  coverUrl?: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  /** true sampai Firebase selesai memulihkan sesi. */
  loading: boolean;
  /** true bila tidak login, atau profil & status premium akun ini sudah dimuat. */
  sessionReady: boolean;
  isConfigured: boolean;
  /** "popup" bila selesai di tempat; "redirect" bila halaman sedang dialihkan ke Google. */
  signInWithGoogle: (returnTo?: string) => Promise<"popup" | "redirect">;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Ubah username/foto/sampul (PATCH /auth/profile → Firestore users/{uid}). */
  saveProfile: (changes: ProfileChanges) => Promise<void>;
  /** Terapkan perubahan yang sudah disimpan server (mis. setelah unggah foto). */
  applyProfileChanges: (changes: ProfileChanges) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// ─── Firebase Auth dimuat terpisah ───────────────────────────────────────────
// Ukurannya besar dan di HP ikut memuat skrip login Google, padahal tamu tidak memerlukannya
// untuk melihat beranda.

type FirebaseAuthModule = typeof import("firebase/auth");
let auth: Auth | null = null;
let fb: FirebaseAuthModule | null = null;
let authLoading: Promise<void> | null = null;

const loadAuth = () =>
  (authLoading ??= Promise.all([import("firebase/auth"), import("@/lib/firebaseAuth")]).then(
    ([module, { auth: instance }]) => {
      fb = module;
      auth = instance;
    },
    (error) => {
      authLoading = null; // koneksi putus: boleh dicoba lagi
      throw error;
    }
  ));

const requireAuth = async () => {
  await loadAuth();
  if (!auth || !fb) throw new Error("Login belum dikonfigurasi di web ini.");
  return { a: auth, fb };
};

/** Firebase menyimpan sesi di IndexedDB ini; tanpa itu pengunjung pasti belum pernah login di sini. */
const mayHaveSession = async () => {
  try {
    const databases = await indexedDB.databases();
    return databases.some((d) => d.name === "firebaseLocalStorageDb");
  } catch {
    return true;
  }
};

/** register_screen.dart: username = bagian email sebelum "@". */
const usernameFromEmail = (email: string) => email.trim().split("@")[0];

/** login_screen.dart `_handleSuccess`: data Firestore menimpa data Firebase Auth. */
async function loadProfile(user: User): Promise<UserProfile> {
  const fallback: UserProfile = {
    username: user.displayName || (user.email ? usernameFromEmail(user.email) : "User"),
    photoUrl: user.photoURL,
    coverUrl: null,
    isPremium: false,
  };
  try {
    const [{ doc, getDoc }, { dbLite }] = await Promise.all([
      import("firebase/firestore/lite"),
      import("@/lib/firestoreLite"),
    ]);
    if (!dbLite) return fallback;
    const snap = await getDoc(doc(dbLite, "users", user.uid));
    if (!snap.exists()) return fallback;
    const d = snap.data();
    return {
      username: (d.username as string) || fallback.username,
      photoUrl: (d.photo_url as string) || fallback.photoUrl,
      coverUrl: (d.cover_url as string) || null,
      isPremium: isPremiumActive(d),
    };
  } catch {
    return fallback;
  }
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);

  // Sesi per akun: profil (Firestore) + status tiket/premium dimuat bersamaan.
  // Dipakai bersama oleh onAuthStateChanged dan fungsi login, seperti app yang
  // menunggu data akun (login_screen.dart `_handleSuccess`) sebelum pindah halaman.
  const sessionRef = useRef<{ uid: string | null; promise: Promise<void> } | null>(null);
  const [readyUid, setReadyUid] = useState<string | null>(null);

  const ensureSession = useCallback(
    (nextUser: User | null): Promise<void> => {
      const nextUid = nextUser?.uid ?? null;
      if (sessionRef.current && sessionRef.current.uid === nextUid) return sessionRef.current.promise;

      // Ganti akun / keluar: buang SEMUA data per akun. Bukan invalidate, karena
      // invalidate langsung memuat ulang query lama (kunci akun sebelumnya)
      // dengan token akun baru, sehingga data akun bisa tertukar.
      queryClient.removeQueries({
        predicate: (q) => USER_SCOPED_QUERIES.has(String(q.queryKey[0])),
      });
      setProfile(null);
      setReadyUid(null);

      void startBookmarkSession(nextUser?.uid ?? null);

      if (!nextUser) {
        sessionRef.current = { uid: null, promise: Promise.resolve() };
        return sessionRef.current.promise;
      }

      // Sinkron ke database backend di latar (best-effort, FirestoreService.saveUser).
      void syncCurrentUser().catch(() => undefined);
      const isCurrent = () => sessionRef.current?.uid === nextUser.uid;
      const profileTask = loadProfile(nextUser).then((p) => {
        if (isCurrent()) setProfile(p);
      });
      const ticketsTask = queryClient
        .prefetchQuery({
          queryKey: ["tickets", nextUser.uid, "all"],
          queryFn: () => fetchTicketStatus(),
          staleTime: 30_000,
        })
        .catch(() => undefined);
      const promise = Promise.all([profileTask, ticketsTask]).then(() => {
        if (isCurrent()) setReadyUid(nextUser.uid);
      });
      sessionRef.current = { uid: nextUser.uid, promise };
      return promise;
    },
    [queryClient]
  );

  /** Tunggu data akun siap (maks. SESSION_WAIT_MS). */
  const waitForSession = useCallback(
    (nextUser: User) =>
      Promise.race([
        ensureSession(nextUser),
        new Promise<void>((resolve) => setTimeout(resolve, SESSION_WAIT_MS)),
      ]),
    [ensureSession]
  );

  useEffect(() => {
    // Token selalu diambil dari user aktif; Firebase memperbarui otomatis bila kedaluwarsa.
    setAuthTokenProvider(async () => (auth?.currentUser ? auth.currentUser.getIdToken() : null));
    if (!isFirebaseConfigured) return;

    let left = false;
    let unsubscribe: (() => void) | undefined;
    let cancelWait: (() => void) | undefined;
    const start = () => {
      loadAuth().then(
        () => {
          if (left || !auth || !fb) return;
          // Hasil login Google mode redirect: user diisi lewat onAuthStateChanged,
          // di sini hanya menampilkan galatnya (mis. domain belum diizinkan).
          fb.getRedirectResult(auth).catch((error) => toast.error(describeAuthError(error)));
          unsubscribe = fb.onAuthStateChanged(auth, (nextUser) => {
            void ensureSession(nextUser);
            setUser(nextUser);
            setLoading(false);
          });
        },
        () => !left && setLoading(false)
      );
    };

    if (window.location.pathname !== "/") start();
    else
      void mayHaveSession().then((may) => {
        if (left) return;
        if (may) return start();
        // Tamu baru di beranda: Firebase menunggu sampai pengunjung mulai memakai halamannya.
        void ensureSession(null);
        setLoading(false);
        cancelWait = onFirstInput(start);
      });

    return () => {
      left = true;
      cancelWait?.();
      unsubscribe?.();
    };
  }, [ensureSession]);

  // Heartbeat status online selama login (HeartbeatService app).
  useEffect(() => {
    if (!user) return;
    const beat = () => sendHeartbeat().catch(() => undefined);
    beat();
    const timer = setInterval(beat, HEARTBEAT_INTERVAL_MS);
    const onPageHide = () => sendOffline().catch(() => undefined);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [user]);

  const signInWithGoogle = useCallback(async (returnTo?: string) => {
    // Popup harus dibuka langsung dari klik agar tidak diblokir. Di halaman login Firebase sudah
    // dimuat, jadi await ini selesai seketika.
    const { a, fb } = await requireAuth();
    const provider = new fb.GoogleAuthProvider();
    try {
      const credential = await fb.signInWithPopup(a, provider);
      await waitForSession(credential.user);
      return "popup" as const;
    } catch (error) {
      const code = (error as { code?: string })?.code ?? "";
      if (!POPUP_UNAVAILABLE.has(code)) throw error;
      try {
        sessionStorage.setItem(LOGIN_REDIRECT_KEY, returnTo || "/");
      } catch {
        // mode privat: kembali ke beranda
      }
      await fb.signInWithRedirect(a, provider);
      return "redirect" as const;
    }
  }, [waitForSession]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const { a, fb } = await requireAuth();
    const credential = await fb.signInWithEmailAndPassword(a, email.trim(), password);
    await fb.reload(credential.user);
    const fresh = a.currentUser!;
    const createdAt = fresh.metadata.creationTime ? new Date(fresh.metadata.creationTime) : null;
    if (!fresh.emailVerified && (!createdAt || createdAt > VERIFICATION_CUTOFF)) {
      await fb.signOut(a);
      throw new EmailNotVerifiedError(fresh.email || email);
    }
    // Sama dengan app: profil & status premium dimuat dulu, baru pindah halaman.
    await waitForSession(fresh);
  }, [waitForSession]);

  const registerWithEmail = useCallback(async (email: string, password: string) => {
    const { a, fb } = await requireAuth();
    const username = usernameFromEmail(email);
    const credential = await fb.createUserWithEmailAndPassword(a, email.trim(), password);
    await fb.updateProfile(credential.user, { displayName: username });
    await sendVerificationEmail(credential.user.email || email, username);
    // FirestoreService.saveUser(user, username): sync + PATCH /auth/profile.
    await syncCurrentUser().catch(() => undefined);
    await updateUserProfile({ username }).catch(() => undefined);
    // Harus verifikasi email dulu sebelum bisa masuk.
    await fb.signOut(a);
  }, []);

  const resendVerification = useCallback(async (email: string) => {
    await sendVerificationEmail(email, usernameFromEmail(email));
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(email.trim());
  }, []);

  const signOut = useCallback(async () => {
    if (!auth || !fb) return;
    await sendOffline().catch(() => undefined);
    // Cache per akun dibuang oleh onAuthStateChanged.
    await fb.signOut(auth);
  }, []);

  const applyProfileChanges = useCallback((changes: ProfileChanges) => {
    const current = auth?.currentUser;
    if (!current || !fb) return;
    // Backend juga memperbarui Firebase Auth; di sini cukup salinan lokalnya.
    if (changes.username !== undefined || changes.photoUrl !== undefined) {
      void fb.updateProfile(current, {
        ...(changes.username !== undefined ? { displayName: changes.username } : {}),
        ...(changes.photoUrl !== undefined ? { photoURL: changes.photoUrl } : {}),
      }).catch(() => undefined);
    }
    setProfile((prev) =>
      prev && sessionRef.current?.uid === current.uid
        ? {
            ...prev,
            ...(changes.username !== undefined ? { username: changes.username } : {}),
            ...(changes.photoUrl !== undefined ? { photoUrl: changes.photoUrl } : {}),
            ...(changes.coverUrl !== undefined ? { coverUrl: changes.coverUrl } : {}),
          }
        : prev
    );
  }, []);

  const saveProfile = useCallback(async (changes: ProfileChanges) => {
    const current = auth?.currentUser;
    if (!current) throw new Error("Belum login");
    await updateUserProfile({
      ...(changes.username !== undefined ? { username: changes.username } : {}),
      ...(changes.photoUrl !== undefined ? { photo_url: changes.photoUrl } : {}),
      ...(changes.coverUrl !== undefined ? { cover_url: changes.coverUrl } : {}),
    });
    applyProfileChanges(changes);
  }, [applyProfileChanges]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      sessionReady: !loading && (!user || readyUid === user.uid),
      isConfigured: isFirebaseConfigured,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      resendVerification,
      resetPassword,
      signOut,
      saveProfile,
      applyProfileChanges,
    }),
    [user, profile, loading, readyUid, signInWithGoogle, signInWithEmail, registerWithEmail, resendVerification, resetPassword, signOut, saveProfile, applyProfileChanges]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam <AuthProvider>");
  return ctx;
};
