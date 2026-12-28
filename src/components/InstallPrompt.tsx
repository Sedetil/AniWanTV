import { useEffect, useState, useSyncExternalStore } from "react";
import { Compass, Download, Ellipsis, Share, Smartphone, SquarePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  clearInstallPrompt,
  getInstallPrompt,
  iosBrowser,
  isAndroid,
  isStandalone,
  onInstallPromptChange,
} from "@/lib/pwa";
import { APP_DOWNLOAD_URL } from "@/lib/constants";

const DISMISS_KEY = "aniwan.installPrompt.dismissedAt";
const DISMISS_MS = 14 * 24 * 60 * 60 * 1000; // muncul lagi setelah 2 minggu
const SHOW_AFTER_MS = 20_000; // jangan langsung mengganggu saat baru buka

const recentlyDismissed = () => {
  const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
  return Date.now() - at < DISMISS_MS;
};

/**
 * Kartu ajakan pasang:
 * - Android  → unduh APK aplikasi asli (fitur lengkap: tiket dari iklan berhadiah, dll.)
 * - iPhone   → cara Tambah ke Layar Utama (PWA); dari browser dalam aplikasi (Instagram dll.)
 *              diminta buka di Safari dulu, karena di sana tidak bisa dipasang
 * - Desktop  → tombol pasang PWA dari Chrome/Edge
 */
const InstallPrompt = () => {
  const prompt = useSyncExternalStore(
    onInstallPromptChange,
    getInstallPrompt,
    () => null,
  );
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(() => {
    try {
      return isStandalone() || recentlyDismissed();
    } catch {
      return true;
    }
  });
  const android = isAndroid();
  const ios = android || prompt ? null : iosBrowser();

  useEffect(() => {
    const t = setTimeout(() => setReady(true), SHOW_AFTER_MS);
    return () => clearTimeout(t);
  }, []);

  if (hidden || !ready || (!android && !prompt && !ios)) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setHidden(true);
  };

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    clearInstallPrompt();
    if (outcome === "accepted") setHidden(true);
    else dismiss();
  };

  return (
    <div
      role="dialog"
      aria-label={android ? "Unduh aplikasi AniWanTV" : "Pasang AniWanTV"}
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+6.25rem)] z-[60] mx-auto max-w-md rounded-2xl border border-border bg-card p-4 shadow-xl shadow-black/40 animate-fade-in md:bottom-6"
    >
      <button
        onClick={dismiss}
        aria-label="Tutup"
        className="absolute right-2 top-2 rounded-full p-1.5 text-muted-foreground hover:bg-muted"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="flex items-start gap-3 pr-6">
        <img
          src="/icon-132.webp"
          alt=""
          width={44}
          height={44}
          className="h-11 w-11 shrink-0 rounded-xl"
        />
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold">
            {android ? "Unduh aplikasi Android" : "Pasang AniWanTV"}
          </p>
          {android ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Lebih lancar di aplikasi: dapat tiket gratis dari iklan berhadiah
              untuk membuka episode terkunci.
            </p>
          ) : ios === "inapp" ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Ketuk <Ellipsis className="inline h-3.5 w-3.5 align-[-2px]" />{" "}
              menu di pojok, pilih{" "}
              <Compass className="inline h-3.5 w-3.5 align-[-2px]" />{" "}
              <b>Buka di Safari</b> (atau <b>Buka di browser</b>), lalu
              tambahkan ke Layar Utama dari sana.
            </p>
          ) : ios ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Ketuk <Share className="inline h-3.5 w-3.5 align-[-2px]" />{" "}
              <b>Bagikan</b>
              {ios === "safari"
                ? " (di iOS terbaru ada di dalam menu •••)"
                : " di kolom alamat"}
              , lalu pilih{" "}
              <SquarePlus className="inline h-3.5 w-3.5 align-[-2px]" />{" "}
              <b>Tambah ke Layar Utama</b>. Kalau tidak ada, gulir daftarnya
              ke bawah.
            </p>
          ) : (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Buka lebih cepat langsung dari layar utama, tampil penuh seperti
              aplikasi.
            </p>
          )}
        </div>
      </div>
      {android ? (
        <Button asChild size="sm" className="mt-3 w-full rounded-full">
          <a href={APP_DOWNLOAD_URL} onClick={dismiss}>
            <Smartphone className="h-4 w-4" /> Unduh aplikasi
          </a>
        </Button>
      ) : (
        !ios && (
          <Button
            onClick={install}
            size="sm"
            className="mt-3 w-full rounded-full"
          >
            <Download className="h-4 w-4" /> Pasang sekarang
          </Button>
        )
      )}
    </div>
  );
};

export default InstallPrompt;
