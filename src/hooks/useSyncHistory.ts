import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface SyncOperation {
  id: string;
  operation_type: 'import' | 'export' | 'backup' | 'sync' | 'delete' | 'restore';
  source_system: string;
  target_table: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  records_processed: number;
  records_failed: number;
  error_details: Record<string, unknown> | null;
  triggered_by: string | null;
  started_at: string;
  completed_at: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface DataFlowLog {
  id: string;
  flow_name: string;
  source_endpoint: string | null;
  destination_table: string;
  payload_hash: string | null;
  records_count: number;
  processing_time_ms: number | null;
  status: string;
  error_message: string | null;
  triggered_by: string | null;
  created_at: string;
}

export interface SyncFilters {
  operation_type?: string;
  source_system?: string;
  status?: string;
  limit?: number;
  offset?: number;
}

export function useSyncHistory() {
  const [operations, setOperations] = useState<SyncOperation[]>([]);
  const [flows, setFlows] = useState<DataFlowLog[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchOperations = useCallback(async (filters: SyncFilters = {}) => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (filters.operation_type) params.set('operation_type', filters.operation_type);
      if (filters.source_system) params.set('source_system', filters.source_system);
      if (filters.status) params.set('status', filters.status);
      if (filters.limit) params.set('limit', filters.limit.toString());
      if (filters.offset) params.set('offset', filters.offset.toString());

      const { data, error: fetchError } = await supabase.functions.invoke(
        `backend-sync-history?${params.toString()}`,
        { method: 'GET' }
      );

      if (fetchError) throw fetchError;
      setOperations(data?.operations || []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch sync operations';
      setError(message);
      console.error('Error fetching sync operations:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchFlows = useCallback(async (limit = 20) => {
    setIsLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase.functions.invoke(
        `backend-sync-history/flows?limit=${limit}`,
        { method: 'GET' }
      );

      if (fetchError) throw fetchError;
      setFlows(data?.flows || []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch data flows';
      setError(message);
      console.error('Error fetching data flows:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const startOperation = useCallback(async (
    operation_type: SyncOperation['operation_type'],
    source_system: string,
    target_table: string,
    metadata?: Record<string, unknown>
  ) => {
    try {
      const { data, error: invokeError } = await supabase.functions.invoke(
        'backend-sync-history/start',
        {
          method: 'POST',
          body: { operation_type, source_system, target_table, metadata }
        }
      );

      if (invokeError) throw invokeError;
      return data?.operation as SyncOperation;
    } catch (err) {
      console.error('Error starting sync operation:', err);
      throw err;
    }
  }, []);

  const completeOperation = useCallback(async (
    operation_id: string,
    records_processed: number,
    records_failed = 0,
    metadata?: Record<string, unknown>
  ) => {
    try {
      const { data, error: invokeError } = await supabase.functions.invoke(
        'backend-sync-history/complete',
        {
          method: 'POST',
          body: { operation_id, records_processed, records_failed, metadata }
        }
      );

      if (invokeError) throw invokeError;
      return data?.operation as SyncOperation;
    } catch (err) {
      console.error('Error completing sync operation:', err);
      throw err;
    }
  }, []);

  const failOperation = useCallback(async (
    operation_id: string,
    error_message: string,
    error_details?: Record<string, unknown>
  ) => {
    try {
      const { data, error: invokeError } = await supabase.functions.invoke(
        'backend-sync-history/fail',
        {
          method: 'POST',
          body: { operation_id, error_message, error_details }
        }
      );

      if (invokeError) throw invokeError;
      return data?.operation as SyncOperation;
    } catch (err) {
      console.error('Error failing sync operation:', err);
      throw err;
    }
  }, []);

  return {
    operations,
    flows,
    isLoading,
    error,
    fetchOperations,
    fetchFlows,
    startOperation,
    completeOperation,
    failOperation,
  };
}
