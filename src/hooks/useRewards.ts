// ─── Check-in & misi harian (React Query, per akun) ───────────────────────────
// Kunci query memuat uid dan terdaftar di USER_SCOPED_QUERIES (AuthContext),
// jadi dibuang otomatis saat keluar / ganti akun.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { getCheckInStatus, performCheckIn } from "@/services/checkin";
import { claimMissionReward, getMissionsStatus } from "@/services/missions";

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

/** Setelah tiket bertambah: segarkan status check-in, misi, dan saldo tiket. */
const useRefreshRewards = () => {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      ["checkinStatus", "missionsStatus", "tickets"].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] })
      )
    );
};

export const useCheckInMutation = () => {
  const refresh = useRefreshRewards();
  return useMutation({ mutationFn: performCheckIn, onSettled: refresh });
};

export const useClaimMission = () => {
  const refresh = useRefreshRewards();
  return useMutation({ mutationFn: claimMissionReward, onSettled: refresh });
};
