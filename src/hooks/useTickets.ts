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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["episodeSources"] });
    },
  });
};
