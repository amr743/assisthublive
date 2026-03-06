import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { KPITargetConfig, DEFAULT_KPI_CONFIG } from '@/lib/kpiCalculations';

export function useKPITargets(month?: Date) {
  const [config, setConfig] = useState<KPITargetConfig>(DEFAULT_KPI_CONFIG);
  const [loading, setLoading] = useState(true);

  const targetMonth = month || new Date();
  const monthKey = `${targetMonth.getFullYear()}-${String(targetMonth.getMonth() + 1).padStart(2, '0')}-01`;

  const fetchTargets = useCallback(async () => {
    try {
      // Try to get the specific month's config
      const { data } = await supabase
        .from('kpi_target_settings')
        .select('*')
        .eq('month', monthKey)
        .maybeSingle();

      if (data) {
        setConfig({
          iurWeight: Number(data.iur_weight) || DEFAULT_KPI_CONFIG.iurWeight,
          iurTarget: Number(data.iur_target) || DEFAULT_KPI_CONFIG.iurTarget,
          sopWeight: Number(data.sop_weight) || DEFAULT_KPI_CONFIG.sopWeight,
          sopTarget: Number(data.sop_target) || DEFAULT_KPI_CONFIG.sopTarget,
          classWeight: Number(data.class_weight) || DEFAULT_KPI_CONFIG.classWeight,
          classTarget: Number(data.class_target) || DEFAULT_KPI_CONFIG.classTarget,
          referralWeight: Number(data.referral_weight) || DEFAULT_KPI_CONFIG.referralWeight,
          referralTarget: Number(data.referral_target) || DEFAULT_KPI_CONFIG.referralTarget,
          qualityGateway: Number(data.quality_gateway) || DEFAULT_KPI_CONFIG.qualityGateway,
        });
      } else {
        // Fall back to most recent config
        const { data: latest } = await supabase
          .from('kpi_target_settings')
          .select('*')
          .order('month', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (latest) {
          setConfig({
            iurWeight: Number(latest.iur_weight) || DEFAULT_KPI_CONFIG.iurWeight,
            iurTarget: Number(latest.iur_target) || DEFAULT_KPI_CONFIG.iurTarget,
            sopWeight: Number(latest.sop_weight) || DEFAULT_KPI_CONFIG.sopWeight,
            sopTarget: Number(latest.sop_target) || DEFAULT_KPI_CONFIG.sopTarget,
            classWeight: Number(latest.class_weight) || DEFAULT_KPI_CONFIG.classWeight,
            classTarget: Number(latest.class_target) || DEFAULT_KPI_CONFIG.classTarget,
            referralWeight: Number(latest.referral_weight) || DEFAULT_KPI_CONFIG.referralWeight,
            referralTarget: Number(latest.referral_target) || DEFAULT_KPI_CONFIG.referralTarget,
            qualityGateway: Number(latest.quality_gateway) || DEFAULT_KPI_CONFIG.qualityGateway,
          });
        } else {
          setConfig(DEFAULT_KPI_CONFIG);
        }
      }
    } catch (err) {
      console.error('Error fetching KPI targets:', err);
      setConfig(DEFAULT_KPI_CONFIG);
    } finally {
      setLoading(false);
    }
  }, [monthKey]);

  useEffect(() => {
    fetchTargets();
  }, [fetchTargets]);

  return { config, loading, refetch: fetchTargets };
}
