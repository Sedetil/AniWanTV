// ─── Check-in & Streak (backend /api/v2/checkin/*) ───────────────────────────
// Status di-cache oleh React Query per akun (lihat hooks/useRewards.ts), bukan
// localStorage, agar tidak tertukar saat ganti akun.

import { apiRequest } from "@/api/client";

export interface Badge {
  days: number;
  badge: string;
  reward: number;
}

export interface MilestoneReward {
  days: number;
  reward: number;
  badge: string;
}

export interface NextMilestone extends MilestoneReward {
  /** Hari check-in berturut-turut yang masih dibutuhkan. */
  remainingDays: number;
}

export interface CheckInStatus {
  /** Streak yang berlaku hari ini (0 bila sudah putus). */
  currentStreak: number;
  lastCheckInDate: string | null;
  checkInCycle: number;
  canCheckIn: boolean;
  claimedMilestones: number[];
  tickets: number;
  checkedInToday?: boolean;
  /** Kotak kalender siklus yang sudah terisi. */
  completedDays?: number;
  /** Hari siklus untuk check-in hari ini (sudah / akan dilakukan). */
  todayCycleDay?: number;
  cycleLength?: number;
  rewards?: { dailyReward: number; day7Bonus: number };
  nextMilestone?: NextMilestone | null;
  /** Badge permanen (tidak hilang saat streak putus). */
  badges?: Badge[];
}

export interface CheckInResult {
  success: boolean;
  code?: string;
  message: string;
  reward?: number;
  newStreak?: number;
  cycle?: number;
  cycleDay?: number;
  milestoneReward?: MilestoneReward | null;
  remainingTickets?: number;
}

export async function getCheckInStatus(): Promise<CheckInStatus> {
  const response = await apiRequest<{ success: boolean } & CheckInStatus>("/api/v2/checkin/status", {
    auth: "required",
  });
  if (!response.success) throw new Error("Gagal memuat status check-in");
  return response;
}

export function performCheckIn(): Promise<CheckInResult> {
  return apiRequest<CheckInResult>("/api/v2/checkin", { method: "POST", body: {}, auth: "required" });
}
