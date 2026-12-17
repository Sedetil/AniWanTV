// ─── Kosmetik (React Query) ───────────────────────────────────────────────────

import { useMemo } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchCosmeticsCatalog,
  fetchMyProgress,
  fetchPublicCosmetics,
  type PublicCosmetics,
} from "@/api/cosmetics";

const CHUNK = 50;

/** Level + item yang dipakai untuk banyak akun (chat, profil). Publik, tanpa login. */
export function usePublicCosmetics(uids: (string | undefined | null)[]) {
  const key = useMemo(() => [...new Set(uids.filter((u): u is string => Boolean(u)))].sort(), [uids]);
  const chunks = useMemo(() => {
    const out: string[][] = [];
    for (let i = 0; i < key.length; i += CHUNK) out.push(key.slice(i, i + CHUNK));
    return out;
  }, [key]);
  const results = useQueries({
    queries: chunks.map((chunk) => ({
      queryKey: ["cosmeticsPublic", chunk.join(",")],
      queryFn: () => fetchPublicCosmetics(chunk),
      staleTime: 60_000,
      retry: 1,
    })),
  });
  return useMemo(
    () => Object.assign({}, ...results.map((r) => r.data ?? {})) as Record<string, PublicCosmetics>,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [results.map((r) => r.dataUpdatedAt).join(",")]
  );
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
