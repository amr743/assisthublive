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

export interface BackupInfo {
  id: string;
  type: string;
  status: string;
  tables: string[];
  description?: string;
  recordsProcessed: number;
  startedAt: string;
  completedAt: string | null;
}

export interface BackupStatus {
  service: string;
  status: 'ready' | 'not_configured' | 'error';
  googleDriveConnected: boolean;
  lastBackup: {
    id: string;
    status: string;
    timestamp: string;
    tables: string[];
  } | null;
  recentBackupCount: number;
  allowedTables: string[];
}

export function useBackendMetrics() {
  const [stats, setStats] = useState<BackendStats | null>(null);
  const [backupStatus, setBackupStatus] = useState<BackupStatus | null>(null);
  const [backups, setBackups] = useState<BackupInfo[]>([]);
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

  const fetchBackupStatus = useCallback(async () => {
    try {
      const { data, error: fetchError } = await supabase.functions.invoke(
        'google-drive-backup/status',
        { method: 'GET' }
      );

      if (fetchError) throw fetchError;
      setBackupStatus(data as BackupStatus);
    } catch (err) {
      console.error('Error fetching backup status:', err);
    }
  }, []);

  const fetchBackups = useCallback(async (limit = 20) => {
    try {
      const { data, error: fetchError } = await supabase.functions.invoke(
        `google-drive-backup/backups?limit=${limit}`,
        { method: 'GET' }
      );

      if (fetchError) throw fetchError;
      setBackups(data?.backups || []);
    } catch (err) {
      console.error('Error fetching backups:', err);
    }
  }, []);

  const createBackup = useCallback(async (tables: string[], description?: string) => {
    setIsLoading(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke(
        'google-drive-backup/backup',
        {
          method: 'POST',
          body: { tables, description }
        }
      );

      if (invokeError) throw invokeError;
      
      // Refresh backups list
      await fetchBackups();
      
      return data;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create backup';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [fetchBackups]);

  const restoreBackup = useCallback(async (backup_id: string, tables?: string[]) => {
    setIsLoading(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke(
        'google-drive-backup/restore',
        {
          method: 'POST',
          body: { backup_id, tables }
        }
      );

      if (invokeError) throw invokeError;
      return data;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to restore backup';
      setError(message);
      throw err;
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
    fetchBackupStatus();
  }, [fetchStats, fetchBackupStatus]);

  return {
    stats,
    backupStatus,
    backups,
    isLoading,
    error,
    fetchStats,
    fetchBackupStatus,
    fetchBackups,
    createBackup,
    restoreBackup,
    getTotalRecords,
  };
}
