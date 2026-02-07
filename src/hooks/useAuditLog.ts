import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/**
 * Hook for logging user actions to user_action_log table.
 * Fire-and-forget: never blocks UI or shows errors.
 */
export function useAuditLog() {
  const { user } = useAuth();

  const logAction = useCallback(
    (
      actionType: string,
      actionDetail: string,
      targetEntity?: string,
      targetId?: string,
      metadata?: Record<string, unknown>
    ) => {
      if (!user?.id) return;

      // Fire and forget — don't await
      supabase
        .from('user_action_log')
        .insert([{
          user_id: user.id,
          action_type: actionType,
          action_detail: actionDetail,
          target_entity: targetEntity || null,
          target_id: targetId || null,
          metadata: (metadata || {}) as any,
        }] as any)
        .then(({ error }) => {
          if (error) console.warn('Audit log insert failed:', error.message);
        });
    },
    [user?.id]
  );

  return { logAction };
}
