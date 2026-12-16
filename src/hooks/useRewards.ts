// ─── Check-in & misi harian (React Query, per akun) ───────────────────────────
// Kunci query memuat uid dan terdaftar di USER_SCOPED_QUERIES (AuthContext),
// jadi dibuang otomatis saat keluar / ganti akun.

import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import type { TicketStatus } from "@/api/animeApi";
import { type CheckInStatus, getCheckInStatus, performCheckIn } from "@/services/checkin";
import { claimMissionReward, getMissionsStatus, type MissionsStatus } from "@/services/missions";

export const useCheckInStatus = (enabled = true) => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["checkinStatus", user?.uid ?? "guest"],
    queryFn: getCheckInStatus,
    enabled: Boolean(user) && enabled,
    staleTime: 60_000,
  });
};

export const useMissionsStatus = (enabled = true) => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["missionsStatus", user?.uid ?? "guest"],
    queryFn: getMissionsStatus,
    enabled: Boolean(user) && enabled,
    staleTime: 30_000,
  });
};

/** Saldo tiket di semua cache status tiket (header, menu akun, halaman nonton). */
const setTicketBalance = (queryClient: QueryClient, tickets: number | undefined) => {
  if (typeof tickets !== "number") return;
  queryClient.setQueriesData<TicketStatus>({ queryKey: ["tickets"] }, (old) => (old ? { ...old, tickets } : old));
};

/** Sinkronkan ulang dengan server di belakang layar (tampilan sudah diperbarui). */
const refreshInBackground = (queryClient: QueryClient, keys: string[]) => {
  keys.forEach((key) => void queryClient.invalidateQueries({ queryKey: [key] }));
};

export const useCheckInMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: performCheckIn,
    onSuccess: async (result) => {
      await queryClient.cancelQueries({ queryKey: ["checkinStatus"] });
      // Langsung tampilkan hasil check-in tanpa menunggu status dimuat ulang.
      queryClient.setQueriesData<CheckInStatus>({ queryKey: ["checkinStatus"] }, (old) => {
        if (!old) return old;
        if (!result.success) {
          return result.code === "ALREADY_CHECKED_IN" ? { ...old, canCheckIn: false, checkedInToday: true } : old;
        }
        const streak = result.newStreak ?? old.currentStreak + 1;
        const day = result.cycleDay ?? (old.todayCycleDay ?? 1);
        const milestone = result.milestoneReward;
        const badges = milestone && !old.badges?.some((b) => b.days === milestone.days)
          ? [...(old.badges ?? []), milestone]
          : old.badges;
        const next = old.nextMilestone;
        return {
          ...old,
          canCheckIn: false,
          checkedInToday: true,
          currentStreak: streak,
          checkInCycle: day + 1,
          completedDays: day,
          todayCycleDay: day,
          tickets: result.remainingTickets ?? old.tickets,
          claimedMilestones: milestone ? [...old.claimedMilestones, milestone.days] : old.claimedMilestones,
          badges,
          nextMilestone:
            next && streak < next.days ? { ...next, remainingDays: next.days - streak } : next ? null : next,
        };
      });
      if (result.success) setTicketBalance(queryClient, result.remainingTickets);
    },
    onSettled: () => refreshInBackground(queryClient, ["checkinStatus", "missionsStatus", "tickets"]),
  });
};

export const useClaimMission = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: claimMissionReward,
    onSuccess: async (result) => {
      const claimed = result.success || result.code === "ALREADY_CLAIMED";
      if (!claimed) return;
      await queryClient.cancelQueries({ queryKey: ["missionsStatus"] });
      queryClient.setQueriesData<MissionsStatus>({ queryKey: ["missionsStatus"] }, (old) =>
        old
          ? {
              ...old,
              watchEpisodes: { ...old.watchEpisodes, claimed: true },
              readChapters: { ...old.readChapters, claimed: true },
              dailyRewardCount: old.dailyRewardCount + (result.success ? result.reward ?? 0 : 0),
              activity: old.activity ? { ...old.activity, claimed: true } : old.activity,
            }
          : old
      );
      if (result.success) setTicketBalance(queryClient, result.remainingTickets);
    },
    onSettled: () => refreshInBackground(queryClient, ["missionsStatus", "tickets"]),
  });
};
