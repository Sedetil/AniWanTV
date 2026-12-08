// ─── useCheckIn Hook ──────────────────────────────────────────────────────────
// React hook untuk check-in status dengan auto-refresh dan caching.

import { useState, useEffect, useCallback } from "react";
import { getCheckInStatus, type CheckInStatus } from "@/services/checkin";

export function useCheckIn() {
  const [status, setStatus] = useState<CheckInStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchStatus = useCallback(async (useCache = true) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getCheckInStatus(useCache);
      setStatus(data);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Failed to fetch check-in status"));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refresh = useCallback(() => {
    return fetchStatus(false);
  }, [fetchStatus]);

  useEffect(() => {
    fetchStatus(true);
  }, [fetchStatus]);

  return {
    status,
    isLoading,
    error,
    refresh,
  };
}
