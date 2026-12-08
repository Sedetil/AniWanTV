// ─── useMissions Hook ─────────────────────────────────────────────────────────
// React hook untuk missions status dengan auto-refresh dan caching.

import { useState, useEffect, useCallback } from "react";
import { getMissionsStatus, type MissionsStatus } from "@/services/missions";

export function useMissions() {
  const [status, setStatus] = useState<MissionsStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchStatus = useCallback(async (useCache = true) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getMissionsStatus(useCache);
      setStatus(data);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Failed to fetch missions status"));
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
