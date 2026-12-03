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

/** Akses satu episode menurut aturan backend. */
export const getEpisodeAccess = (
  status: TicketStatus | undefined,
  episodeId: string,
  episodeNumber: number
): "free" | "premium" | "unlocked" | "locked" => {
  const freeLimit = status?.freeEpisodesLimit ?? 2;
  if (episodeNumber <= freeLimit) return "free";
  if (status?.isPremium) return "premium";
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
