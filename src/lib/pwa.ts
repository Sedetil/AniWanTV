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

/** iPhone/iPad di Safari: tidak ada tombol pasang otomatis, harus lewat menu Bagikan. */
export const isIosSafari = () => {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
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
