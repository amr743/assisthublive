import { useState, useCallback, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface BackendStats {
  tableCounts: Record<string, number>;
  syncOperations: {
    today: number;
    thisWeek: number;
    successRate: number;
    failureRate: number;
  };
  lastUpdated: string;
}

export function useBackendMetrics() {
  const [stats, setStats] = useState<BackendStats | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase.functions.invoke(
        'backend-sync-history/stats',
        { method: 'GET' }
      );

      if (fetchError) throw fetchError;
      setStats(data as BackendStats);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch backend stats';
      setError(message);
      console.error('Error fetching backend stats:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Calculate total records from stats
  const getTotalRecords = useCallback(() => {
    if (!stats?.tableCounts) return 0;
    return Object.values(stats.tableCounts).reduce((sum, count) => sum + count, 0);
  }, [stats]);

  // Auto-refresh stats on mount
  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return {
    stats,
    isLoading,
    error,
    fetchStats,
    getTotalRecords,
  };
}
