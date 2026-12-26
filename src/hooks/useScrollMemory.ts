import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

// Diingat per entri riwayat (location.key): membuka halaman lewat link selalu dapat
// key baru (mulai dari atas), tombol kembali memakai key lama (posisi lama).
const positions = new Map<string, number>();
const states = new Map<string, unknown>();

/** Pemutar & pembaca komik mengatur posisi gulirnya sendiri. */
const managesOwnScroll = (pathname: string) => /^\/(watch|read)\//.test(pathname);

const RESTORE_LIMIT_MS = 4000;
const SETTLED_MS = 700;
const USER_INPUT = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/**
 * Gulir ke posisi `top` dan tahan di sana selama isi halaman masih dimuat (bagian di atasnya
 * bisa menyusul dan menggeser isi). Selesai bila tinggi halaman sudah tetap, atau begitu
 * pengguna menggulir sendiri. Mengembalikan fungsi pembatal.
 */
const restoreTo = (top: number) => {
  const startedAt = performance.now();
  let height = 0;
  let changedAt = startedAt;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    USER_INPUT.forEach((type) => window.removeEventListener(type, stop));
  };
  const step = () => {
    const now = performance.now();
    const current = document.documentElement.scrollHeight;
    if (current !== height) {
      height = current;
      changedAt = now;
    }
    const max = Math.max(0, height - window.innerHeight);
    const expired = now - startedAt > RESTORE_LIMIT_MS;
    if ((max >= top || expired) && Math.abs(window.scrollY - Math.min(top, max)) > 1) {
      window.scrollTo({ top, behavior: "instant" });
    }
    if (expired || (max >= top && now - changedAt > SETTLED_MS)) return stop();
    frame = requestAnimationFrame(step);
  };
  USER_INPUT.forEach((type) => window.addEventListener(type, stop, { passive: true }));
  frame = requestAnimationFrame(step);
  return stop;
};

/**
 * Tombol kembali membuka halaman di posisi gulir terakhir; halaman baru mulai dari atas.
 * Kembalikan nilainya ke `onExitComplete` (setelah halaman lama selesai menghilang).
 */
export const useScrollMemory = () => {
  const { key, pathname } = useLocation();
  const target = useRef({ key, pathname });
  // Key yang posisinya sedang dicatat; null selama halaman lama masih menghilang.
  const recording = useRef<string | null>(key);
  const cancelRestore = useRef<() => void>(() => {});

  useEffect(() => {
    // Browser tidak ikut menggulir saat pindah halaman; saat reload tetap memakai cara browser.
    const manual = () => { window.history.scrollRestoration = "manual"; };
    const auto = () => { window.history.scrollRestoration = "auto"; };
    const record = () => {
      if (recording.current) positions.set(recording.current, window.scrollY);
    };
    manual();
    window.addEventListener("pageshow", manual);
    window.addEventListener("pagehide", auto);
    window.addEventListener("scroll", record, { passive: true });
    return () => {
      auto();
      cancelRestore.current();
      window.removeEventListener("pageshow", manual);
      window.removeEventListener("pagehide", auto);
      window.removeEventListener("scroll", record);
    };
  }, []);

  const settle = useCallback((resetToTop: boolean) => {
    const { key, pathname } = target.current;
    const saved = managesOwnScroll(pathname) ? undefined : positions.get(key);
    cancelRestore.current();
    if (resetToTop) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    recording.current = key;
    if (saved) cancelRestore.current = restoreTo(saved);
  }, []);

  useLayoutEffect(() => {
    const previous = target.current;
    if (previous.key === key) return;
    target.current = { key, pathname };
    // Hanya query yang berubah (mis. ?page=2): halaman tidak diganti, jadi tidak ada animasi keluar.
    if (previous.pathname === pathname && recording.current) settle(false);
    else recording.current = null;
  }, [key, pathname, settle]);

  return useCallback(() => settle(true), [settle]);
};

/** useState yang nilainya kembali saat halaman dibuka lagi lewat tombol kembali (nomor halaman, tab, hari). */
export const useHistoryState = <T,>(name: string, initial: T | (() => T)) => {
  const { key } = useLocation();
  const id = useRef(`${key}:${name}`).current;
  const [value, setValue] = useState<T>(() =>
    states.has(id) ? (states.get(id) as T) : initial instanceof Function ? initial() : initial
  );
  useEffect(() => {
    states.set(id, value);
  }, [id, value]);
  return [value, setValue] as const;
};
