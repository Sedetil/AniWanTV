// Pilihan server komik global, sama dengan app (SharedPreferences
// 'comic_provider_preference': 'komikindo' | 'shinigami').

import { useCallback, useSyncExternalStore } from "react";
import type { ComicProviderId } from "@/services/comicProgress";

const STORAGE_KEY = "comic_provider_preference";
const CHANGE_EVENT = "aniwan:comic-provider";

export const COMIC_SERVERS: { id: ComicProviderId; name: string; description: string }[] = [
  { id: "komikindo", name: "Server 1", description: "Server utama dengan database judul terlengkap" },
  { id: "shinigami", name: "Server 2", description: "Server alternatif dengan rilisan chapter update cepat" },
];

const read = (): ComicProviderId => {
  try {
    return localStorage.getItem(STORAGE_KEY) === "shinigami" ? "shinigami" : "komikindo";
  } catch {
    return "komikindo";
  }
};

const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange); // tab lain
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
};

export const useComicProvider = () => {
  const provider = useSyncExternalStore(subscribe, read, () => "komikindo" as ComicProviderId);
  const setProvider = useCallback((next: ComicProviderId) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // mode privat: tetap berlaku sampai halaman dimuat ulang
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);
  return [provider, setProvider] as const;
};
