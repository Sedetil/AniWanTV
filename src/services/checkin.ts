// ─── Check-in & Streak Service ───────────────────────────────────────────────
// Sistem check-in harian, streak tracking, dan milestone rewards.
// Terintegrasi dengan sistem tiket AniWanTV.

import { apiRequest } from "@/api/client";

const CHECKIN_CACHE_KEY = "checkin_status_cache";
const CACHE_DURATION = 60000; // 1 menit

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CheckInStatus {
  currentStreak: number;
  lastCheckInDate: string | null;
  checkInCycle: number;
  canCheckIn: boolean;
  claimedMilestones: number[];
  tickets: number;
}

export interface MilestoneReward {
  days: number;
  reward: number;
  badge: string;
}

export interface CheckInResult {
  success: boolean;
  code?: string;
  message: string;
  reward?: number;
  newStreak?: number;
  cycle?: number;
  cycleDay?: number;
  milestoneReward?: MilestoneReward;
  remainingTickets?: number;
}

export interface Badge {
  days: number;
  badge: string;
  reward: number;
}

export interface CheckInHistory {
  id: string;
  date: string;
  streak: number;
  cycleDay: number;
  baseReward: number;
  day7Bonus: number;
  milestoneReward: number;
  totalReward: number;
  checkinAt: string;
}

// ─── Cache ────────────────────────────────────────────────────────────────────

interface CachedStatus {
  data: CheckInStatus;
  timestamp: number;
}

function getCachedStatus(): CheckInStatus | null {
  try {
    const cached = localStorage.getItem(CHECKIN_CACHE_KEY);
    if (!cached) return null;

    const parsed: CachedStatus = JSON.parse(cached);
    const isExpired = Date.now() - parsed.timestamp > CACHE_DURATION;
    
    if (isExpired) {
      localStorage.removeItem(CHECKIN_CACHE_KEY);
      return null;
    }

    return parsed.data;
  } catch {
    return null;
  }
}

function setCachedStatus(data: CheckInStatus): void {
  try {
    const cached: CachedStatus = {
      data,
      timestamp: Date.now(),
    };
    localStorage.setItem(CHECKIN_CACHE_KEY, JSON.stringify(cached));
  } catch {
    // localStorage full or private mode
  }
}

function clearCache(): void {
  try {
    localStorage.removeItem(CHECKIN_CACHE_KEY);
  } catch {
    // ignore
  }
}

// ─── API Calls ────────────────────────────────────────────────────────────────

/**
 * Get check-in status untuk user saat ini.
 * Returns cached data jika masih valid.
 */
export async function getCheckInStatus(useCache = true): Promise<CheckInStatus> {
  if (useCache) {
    const cached = getCachedStatus();
    if (cached) return cached;
  }

  const response = await apiRequest<{ success: boolean } & CheckInStatus>(
    "/api/v2/checkin/status",
    { auth: "required" }
  );

  if (!response.success) {
    throw new Error("Failed to fetch check-in status");
  }

  const status: CheckInStatus = {
    currentStreak: response.currentStreak,
    lastCheckInDate: response.lastCheckInDate,
    checkInCycle: response.checkInCycle,
    canCheckIn: response.canCheckIn,
    claimedMilestones: response.claimedMilestones,
    tickets: response.tickets,
  };

  setCachedStatus(status);
  return status;
}

/**
 * Perform daily check-in.
 * Returns check-in result dengan reward details.
 */
export async function performCheckIn(): Promise<CheckInResult> {
  const response = await apiRequest<CheckInResult>("/api/v2/checkin/", {
    method: "POST",
    body: {},
    auth: "required",
  });

  // Clear cache agar status terbaru di-fetch
  clearCache();

  return response;
}

/**
 * Get earned badges untuk user.
 */
export async function getBadges(): Promise<Badge[]> {
  const response = await apiRequest<{ success: boolean; badges: Badge[] }>(
    "/api/v2/checkin/badges",
    { auth: "required" }
  );

  if (!response.success) {
    throw new Error("Failed to fetch badges");
  }

  return response.badges;
}

/**
 * Get check-in history.
 */
export async function getCheckInHistory(limit = 30): Promise<CheckInHistory[]> {
  const response = await apiRequest<{ success: boolean; history: CheckInHistory[] }>(
    `/api/v2/checkin/history?limit=${limit}`,
    { auth: "required" }
  );

  if (!response.success) {
    throw new Error("Failed to fetch check-in history");
  }

  return response.history;
}

/**
 * Clear cached check-in data (called on logout).
 */
export function clearCheckInCache(): void {
  clearCache();
}
