import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface ApiCallLog {
  id: string;
  functionName: string;
  status: 'success' | 'error';
  statusCode?: number;
  duration: number;
  error?: string;
  timestamp: Date;
}

const MAX_LOGS = 20;

export function useApiDiagnostics() {
  const [apiCalls, setApiCalls] = useState<ApiCallLog[]>([]);

  const addLog = useCallback((log: ApiCallLog) => {
    setApiCalls(prev => [log, ...prev].slice(0, MAX_LOGS));
  }, []);

  const invokeWithDiagnostics = useCallback(async (
    functionName: string,
    body?: Record<string, any>
  ) => {
    const start = performance.now();
    const logId = crypto.randomUUID();

    try {
      const { data, error } = await supabase.functions.invoke(functionName, { body });
      const duration = Math.round(performance.now() - start);

      if (error) {
        addLog({
          id: logId,
          functionName,
          status: 'error',
          duration,
          error: error.message || String(error),
          timestamp: new Date(),
        });
        return { data: null, error };
      }

      addLog({
        id: logId,
        functionName,
        status: 'success',
        statusCode: 200,
        duration,
        timestamp: new Date(),
      });

      return { data, error: null };
    } catch (err: any) {
      const duration = Math.round(performance.now() - start);
      addLog({
        id: logId,
        functionName,
        status: 'error',
        duration,
        error: err.message || String(err),
        timestamp: new Date(),
      });
      return { data: null, error: err };
    }
  }, [addLog]);

  const clearLogs = useCallback(() => {
    setApiCalls([]);
  }, []);

  return { apiCalls, invokeWithDiagnostics, clearLogs, addLog };
}

/** Parse edge function errors into user-friendly messages */
export function parseEdgeFunctionError(error: any): string {
  const msg = typeof error === 'string' ? error : error?.message || error?.error || String(error);
  const lower = msg.toLowerCase();

  if (lower.includes('rate limit') || lower.includes('429') || lower.includes('too many requests')) {
    return 'AI rate limit reached. Please wait a moment and try again.';
  }
  if (lower.includes('402') || lower.includes('payment') || lower.includes('credits')) {
    return 'AI credits exhausted. Contact your administrator.';
  }
  if (lower.includes('rls') || lower.includes('policy') || lower.includes('permission denied')) {
    return 'Permission denied. Check your role access.';
  }
  if (lower.includes('not found') || lower.includes('404') || lower.includes('no route')) {
    return 'Service endpoint not available. Contact your administrator.';
  }
  if (lower.includes('unauthorized') || lower.includes('401') || lower.includes('invalid token')) {
    return 'Session expired. Please sign in again.';
  }
  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('deadline')) {
    return 'Request timed out. The audio may be too long — try a shorter clip.';
  }
  if (lower.includes('ai service unavailable') || lower.includes('no api keys')) {
    return 'AI service is not configured. Contact your administrator.';
  }

  // Return the actual message if no pattern matches
  return msg.length > 200 ? msg.substring(0, 200) + '...' : msg;
}
