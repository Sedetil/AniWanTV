// ─── Daily Missions Service ──────────────────────────────────────────────────
// Sistem misi harian: tonton episode & baca chapter untuk reward tiket.
// Auto-tracking dari aktivitas watch/read user.

import { apiRequest } from "@/api/client";

const MISSIONS_CACHE_KEY = "missions_status_cache";
const CACHE_DURATION = 30000; // 30 detik

// ─── Types ────────────────────────────────────────────────────────────────────

export interface MissionData {
  count: number;
  claimed: boolean;
}

export interface MissionsStatus {
  date: string;
  watchEpisodes: MissionData;
  readChapters: MissionData;
  dailyRewardCount: number;
}

export interface MissionClaimResult {
  success: boolean;
  code?: string;
  message: string;
  reward?: number;
  remainingTickets?: number;
}

export type MissionType = "watchEpisodes" | "readChapters";

// ─── Cache ────────────────────────────────────────────────────────────────────

interface CachedMissions {
  data: MissionsStatus;
  timestamp: number;
}

function getCachedMissions(): MissionsStatus | null {
  try {
    const cached = localStorage.getItem(MISSIONS_CACHE_KEY);
    if (!cached) return null;

    const parsed: CachedMissions = JSON.parse(cached);
    const isExpired = Date.now() - parsed.timestamp > CACHE_DURATION;
    
    if (isExpired) {
      localStorage.removeItem(MISSIONS_CACHE_KEY);
      return null;
    }

    return parsed.data;
  } catch {
    return null;
  }
}

function setCachedMissions(data: MissionsStatus): void {
  try {
    const cached: CachedMissions = {
      data,
      timestamp: Date.now(),
    };
    localStorage.setItem(MISSIONS_CACHE_KEY, JSON.stringify(cached));
  } catch {
    // localStorage full or private mode
  }
}

function clearCache(): void {
  try {
    localStorage.removeItem(MISSIONS_CACHE_KEY);
  } catch {
    // ignore
  }
}

// ─── API Calls ────────────────────────────────────────────────────────────────

/**
 * Get daily missions status.
 * Returns cached data jika masih valid.
 */
export async function getMissionsStatus(useCache = true): Promise<MissionsStatus> {
  if (useCache) {
    const cached = getCachedMissions();
    if (cached) return cached;
  }

  const response = await apiRequest<{ success: boolean } & MissionsStatus>(
    "/api/v2/missions/status",
    { auth: "required" }
  );

  if (!response.success) {
    throw new Error("Failed to fetch missions status");
  }

  const status: MissionsStatus = {
    date: response.date,
    watchEpisodes: response.watchEpisodes,
    readChapters: response.readChapters,
    dailyRewardCount: response.dailyRewardCount,
  };

  setCachedMissions(status);
  return status;
}

/**
 * Track episode watch untuk mission progress.
 * Called automatically setelah episode completed (90%+).
 */
export async function trackEpisodeWatch(episodeId: string): Promise<void> {
  try {
    await apiRequest<{ success: boolean; watchCount?: number }>(
      "/api/v2/missions/track/watch",
      {
        method: "POST",
        body: { episodeId },
        auth: "optional", // Optional agar tidak error jika belum login
      }
    );

    // Clear cache agar status terbaru di-fetch
    clearCache();
  } catch (error) {
    // Tracking failure tidak dilempar - tidak critical
    console.warn("Failed to track episode watch:", error);
  }
}

/**
 * Track chapter read untuk mission progress.
 * Called automatically setelah chapter completed.
 */
export async function trackChapterRead(chapterId: string): Promise<void> {
  try {
    await apiRequest<{ success: boolean; readCount?: number }>(
      "/api/v2/missions/track/read",
      {
        method: "POST",
        body: { chapterId },
        auth: "optional", // Optional agar tidak error jika belum login
      }
    );

    // Clear cache agar status terbaru di-fetch
    clearCache();
  } catch (error) {
    // Tracking failure tidak dilempar - tidak critical
    console.warn("Failed to track chapter read:", error);
  }
}

/**
 * Claim mission reward.
 */
export async function claimMissionReward(missionType: MissionType): Promise<MissionClaimResult> {
  const response = await apiRequest<MissionClaimResult>("/api/v2/missions/claim", {
    method: "POST",
    body: { missionType },
    auth: "required",
  });

  // Clear cache agar status terbaru di-fetch
  clearCache();

  return response;
}

/**
 * Clear cached missions data (called on logout).
 */
export function clearMissionsCache(): void {
  clearCache();
}
