import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface ReferralTarget {
  id: string;
  agent_id: string;
  crm_name: string;
  month: string;
  leads_target: number;
  paid_target: number;
}

export function useReferralTargets(month?: Date) {
  const [targets, setTargets] = useState<ReferralTarget[]>([]);
  const [loading, setLoading] = useState(true);

  const targetMonth = month || new Date();
  const monthKey = `${targetMonth.getFullYear()}-${String(targetMonth.getMonth() + 1).padStart(2, '0')}-01`;

  const fetchTargets = useCallback(async () => {
    try {
      const { data } = await supabase
        .from('referral_targets')
        .select('*')
        .eq('month', monthKey);

      setTargets((data as ReferralTarget[]) || []);
    } catch (err) {
      console.error('Error fetching referral targets:', err);
    } finally {
      setLoading(false);
    }
  }, [monthKey]);

  useEffect(() => {
    fetchTargets();
  }, [fetchTargets]);

  // Realtime: auto-refetch when referral_targets change
  useEffect(() => {
    const channel = supabase
      .channel('referral-targets-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'referral_targets' }, () => {
        fetchTargets();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [fetchTargets]);

  const getTargetByCrmName = useCallback((crmName: string): ReferralTarget | undefined => {
    return targets.find(t => t.crm_name.toLowerCase() === crmName.toLowerCase());
  }, [targets]);

  const getTargetByAgentId = useCallback((agentId: string): ReferralTarget | undefined => {
    return targets.find(t => t.agent_id === agentId);
  }, [targets]);

  // Build a map for quick lookup
  const targetMap = new Map<string, ReferralTarget>();
  for (const t of targets) {
    targetMap.set(t.agent_id, t);
    targetMap.set(t.crm_name.toLowerCase(), t);
  }

  return { targets, loading, refetch: fetchTargets, getTargetByCrmName, getTargetByAgentId, targetMap };
}
