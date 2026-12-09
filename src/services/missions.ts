// ─── Misi harian (backend /api/v2/missions/*) ────────────────────────────────
// Satu misi aktivitas: tonton N episode ATAU baca M chapter hari ini.
// Progres dicatat backend saat video / gambar chapter diminta (dengan token),
// jadi web tidak perlu (dan tidak bisa) melaporkannya sendiri.

import { apiRequest } from "@/api/client";

export interface MissionData {
  count: number;
  claimed: boolean;
}

export interface MissionsStatus {
  date: string;
  watchEpisodes: MissionData;
  readChapters: MissionData;
  /** Tiket yang sudah dipakai dari batas harian (check-in + misi). */
  dailyRewardCount: number;
  dailyRewardLimit?: number;
  checkInRewardToday?: number;
  activity?: {
    watchTarget: number;
    readTarget: number;
    reward: number;
    completed: boolean;
    claimed: boolean;
    claimedBy: string | null;
  };
}

export interface MissionClaimResult {
  success: boolean;
  code?: string;
  message: string;
  reward?: number;
  remainingTickets?: number;
}

export async function getMissionsStatus(): Promise<MissionsStatus> {
  const response = await apiRequest<{ success: boolean } & MissionsStatus>("/api/v2/missions/status", {
    auth: "required",
  });
  if (!response.success) throw new Error("Gagal memuat status misi");
  return response;
}

export function claimMissionReward(): Promise<MissionClaimResult> {
  return apiRequest<MissionClaimResult>("/api/v2/missions/claim", {
    method: "POST",
    body: { missionType: "activity" },
    auth: "required",
  });
}
