import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchTicketStatus, unlockEpisode, type TicketStatus, type TicketUnlock } from "@/api/animeApi";
import { useAuth } from "@/contexts/AuthContext";

// Episode yang dibuka di sesi ini, per akun (seperti TicketService._activeAccess
// di app). Dipakai bersama daftar dari server, karena daftar server bisa belum /
// tidak memuat episode itu (mis. anime_id tersimpan berbeda), sedangkan backend
// memeriksa akses video berdasarkan episodeId.
const localUnlocks = new Map<string, Map<string, TicketUnlock>>();

const sameEpisode = (a: string, b: string) => {
  if (a === b) return true;
  try {
    return decodeURIComponent(a) === decodeURIComponent(b);
  } catch {
    return false;
  }
};

const withLocalUnlocks = (uid: string, data: TicketStatus): TicketStatus => {
  const mine = localUnlocks.get(uid);
  if (!mine?.size) return data;
  const now = Date.now();
  const extra = [...mine.values()].filter(
    (u) =>
      new Date(u.expiresAt).getTime() > now &&
      !data.activeUnlocks.some((s) => sameEpisode(s.episodeId, u.episodeId))
  );
  return extra.length ? { ...data, activeUnlocks: [...data.activeUnlocks, ...extra] } : data;
};

/**
 * Status tiket/premium untuk user aktif (atau profil tamu). Selalu mengambil
 * SEMUA episode terbuka (tanpa filter anime): daftarnya kecil (maks. 24 jam) dan
 * sama dengan cache yang sudah dimuat saat login.
 */
export const useTicketStatus = (_animeId?: string) => {
  const { user, loading } = useAuth();
  const uid = user?.uid ?? "guest";
  return useQuery<TicketStatus>({
    queryKey: ["tickets", uid, "all"],
    queryFn: () => fetchTicketStatus(),
    enabled: !loading,
    staleTime: 30_000,
    select: (data) => withLocalUnlocks(uid, data),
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
  if (status?.activeUnlocks.some((u) => sameEpisode(u.episodeId, episodeId))) return "unlocked";
  return "locked";
};

/** Pakai 1 tiket untuk membuka episode 24 jam. */
export const useUnlockEpisode = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: unlockEpisode,
    onSuccess: async (result, vars) => {
      if (!result.success) return;
      await queryClient.cancelQueries({ queryKey: ["tickets"] });
      // Langsung tandai episode terbuka, jadi video mulai dimuat tanpa menunggu
      // status tiket diambil ulang dari server.
      const expiresAt = result.expiresAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      if (!result.isPremium) {
        const uid = user?.uid ?? "guest";
        const mine = localUnlocks.get(uid) ?? new Map<string, TicketUnlock>();
        mine.set(vars.episodeId, { ...vars, expiresAt });
        localUnlocks.set(uid, mine);
      }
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
