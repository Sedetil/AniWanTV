import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchTicketStatus, unlockEpisode, type TicketStatus } from "@/api/animeApi";
import { useAuth } from "@/contexts/AuthContext";

/** Status tiket/premium untuk user aktif (atau profil tamu). */
export const useTicketStatus = (animeId?: string) => {
  const { user, loading } = useAuth();
  return useQuery<TicketStatus>({
    queryKey: ["tickets", user?.uid ?? "guest", animeId ?? "all"],
    queryFn: () => fetchTicketStatus(animeId),
    enabled: !loading,
    staleTime: 30_000,
  });
};

/**
 * Premium menurut status tiket (backend) ATAU profil Firestore — sama dengan app
 * yang memakai AppStateProvider.isPremium. Profil sering lebih dulu siap.
 */
export const useIsPremium = (status: TicketStatus | undefined) => {
  const { profile } = useAuth();
  return status?.isPremium === true || profile?.isPremium === true;
};

/** Akses satu episode menurut aturan backend. */
export const getEpisodeAccess = (
  status: TicketStatus | undefined,
  episodeId: string,
  episodeNumber: number,
  isPremium = status?.isPremium === true
): "free" | "premium" | "unlocked" | "locked" => {
  const freeLimit = status?.freeEpisodesLimit ?? 2;
  if (episodeNumber <= freeLimit) return "free";
  if (isPremium) return "premium";
  if (status?.activeUnlocks.some((u) => u.episodeId === episodeId)) return "unlocked";
  return "locked";
};

/** Pakai 1 tiket untuk membuka episode 24 jam. */
export const useUnlockEpisode = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: unlockEpisode,
    onSuccess: async (result, vars) => {
      if (!result.success) return;
      await queryClient.cancelQueries({ queryKey: ["tickets"] });
      // Langsung tandai episode terbuka, jadi video mulai dimuat tanpa menunggu
      // status tiket diambil ulang dari server.
      const expiresAt = result.expiresAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      queryClient.setQueriesData<TicketStatus>({ queryKey: ["tickets"] }, (old) => {
        if (!old) return old;
        const has = old.activeUnlocks.some((u) => u.episodeId === vars.episodeId);
        return {
          ...old,
          isPremium: old.isPremium || result.isPremium === true,
          tickets: result.remainingTickets ?? old.tickets,
          activeUnlocks: has
            ? old.activeUnlocks
            : [...old.activeUnlocks, { episodeId: vars.episodeId, animeId: vars.animeId, episodeNumber: vars.episodeNumber, expiresAt }],
        };
      });
      // Buang hasil 403 ("terkunci") lama untuk episode ini lalu muat videonya.
      void queryClient.resetQueries({
        queryKey: ["episodeSources"],
        predicate: (q) => q.queryKey.includes(vars.episodeId),
      });
      void queryClient.invalidateQueries({ queryKey: ["tickets"] });
    },
  });
};
