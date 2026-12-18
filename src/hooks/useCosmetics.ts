// ─── Kosmetik (React Query) ───────────────────────────────────────────────────

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { fetchCosmeticsCatalog, fetchMyProgress, type PublicCosmetics } from "@/api/cosmetics";
import {
  getPublicCosmetics,
  getPublicCosmeticsVersion,
  releasePublicCosmetics,
  requestPublicCosmetics,
  retainPublicCosmetics,
  subscribePublicCosmetics,
} from "@/lib/publicCosmeticsStore";

/** Level + item yang dipakai untuk banyak akun (chat, profil). Publik, tanpa login.
 *  Data tersimpan per akun (juga di localStorage): langsung tampil, lalu diperbarui. */
export function usePublicCosmetics(uids: (string | undefined | null)[]) {
  const key = useMemo(
    () => [...new Set(uids.filter((u): u is string => Boolean(u)))].sort().join(","),
    [uids]
  );
  useEffect(() => {
    const list = key ? key.split(",") : [];
    retainPublicCosmetics(list);
    requestPublicCosmetics(list);
    // Halaman yang lama terbuka (chat): ikut perubahan item user lain tiap 60 detik.
    const timer = list.length ? setInterval(() => requestPublicCosmetics(list), 60_000) : undefined;
    return () => {
      if (timer) clearInterval(timer);
      releasePublicCosmetics(list);
    };
  }, [key]);
  const version = useSyncExternalStore(subscribePublicCosmetics, getPublicCosmeticsVersion, getPublicCosmeticsVersion);
  return useMemo(() => {
    const out: Record<string, PublicCosmetics> = {};
    if (key) {
      for (const uid of key.split(",")) {
        const value = getPublicCosmetics(uid);
        if (value) out[uid] = value;
      }
    }
    return out;
    // version: data di store berubah
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);
}

export const useMyProgress = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["cosmeticsMe", user?.uid ?? "guest"],
    queryFn: fetchMyProgress,
    enabled: Boolean(user),
    staleTime: 30_000,
  });
};

export const useCosmeticsCatalog = () =>
  useQuery({ queryKey: ["cosmeticsCatalog"], queryFn: fetchCosmeticsCatalog, staleTime: 5 * 60_000 });
