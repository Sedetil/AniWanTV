// ─── PWA: service worker + ajakan pasang ke layar utama ─────────────────────

/** Daftarkan service worker (hanya build produksi; di dev malah mengganggu HMR). */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => console.warn("[pwa] gagal daftar SW:", error));
  });
}

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Sudah dibuka sebagai aplikasi terpasang? */
export const isStandalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export type IosBrowser = "safari" | "other" | "inapp";

/**
 * Browser di iPhone/iPad (null bila bukan iOS):
 * - "safari": Bagikan → Tambah ke Layar Utama
 * - "other" : Chrome/Firefox/Edge/Opera iOS (iOS 16.4+ juga punya Tambah ke Layar Utama di menu Bagikan)
 * - "inapp" : browser di dalam Instagram/Facebook/TikTok/Line dll. → harus dibuka di Safari dulu
 */
export const iosBrowser = (ua = navigator.userAgent, touchPoints = navigator.maxTouchPoints): IosBrowser | null => {
  const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && touchPoints > 1);
  if (!ios) return null;
  if (/FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|BytedanceWebview|Twitter|Snapchat|Pinterest|GSA\//.test(ua)) return "inapp";
  if (/CriOS|FxiOS|EdgiOS|OPiOS|OPT\//.test(ua)) return "other";
  // WebView aplikasi lain tidak membawa "Safari/" di user agent.
  return /Safari\//.test(ua) ? "safari" : "inapp";
};

/** HP/tablet Android: diarahkan ke APK aplikasi asli, bukan pasang PWA. */
export const isAndroid = () => /Android/i.test(navigator.userAgent);

// Event pasang Android/Chrome datang sangat awal; simpan supaya komponen yang dimuat belakangan masih bisa memakainya.
let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    // Selalu cegah banner bawaan Chrome; di Android event-nya dibuang karena kita arahkan ke APK.
    e.preventDefault();
    if (isAndroid()) return;
    deferredPrompt = e as BeforeInstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    listeners.forEach((l) => l());
  });
}

export const getInstallPrompt = () => deferredPrompt;
export const clearInstallPrompt = () => {
  deferredPrompt = null;
  listeners.forEach((l) => l());
};
export function onInstallPromptChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
