import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { startOfMonth, endOfMonth, format } from 'date-fns';

interface QualityScoreResult {
  averageScore: number;
  totalCalls: number;
  isLoading: boolean;
}

interface MultiAgentScores {
  [agentId: string]: { averageScore: number; totalCalls: number };
}

export function useAgentQualityScore(
  agentId: string | null,
  month?: Date
): QualityScoreResult {
  const [averageScore, setAverageScore] = useState(0);
  const [totalCalls, setTotalCalls] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!agentId) {
      setAverageScore(0);
      setTotalCalls(0);
      return;
    }

    const fetchScore = async () => {
      setIsLoading(true);
      try {
        const targetMonth = month || new Date();
        const monthStart = startOfMonth(targetMonth).toISOString();
        const monthEnd = endOfMonth(targetMonth).toISOString();

        const { data, error } = await supabase
          .from('call_audits')
          .select('overall_score')
          .eq('agent_id', agentId)
          .gte('created_at', monthStart)
          .lte('created_at', monthEnd)
          .not('overall_score', 'is', null);

        if (error) throw error;

        if (data && data.length > 0) {
          const sum = data.reduce((acc, row) => acc + (row.overall_score || 0), 0);
          setAverageScore(Math.round((sum / data.length) * 100) / 100);
          setTotalCalls(data.length);
        } else {
          setAverageScore(0);
          setTotalCalls(0);
        }
      } catch (err) {
        console.error('Error fetching quality score:', err);
        setAverageScore(0);
        setTotalCalls(0);
      } finally {
        setIsLoading(false);
      }
    };

    fetchScore();
  }, [agentId, month?.getMonth(), month?.getFullYear()]);

  return { averageScore, totalCalls, isLoading };
}

export function useMultiAgentQualityScores(
  agentIds: string[],
  month?: Date
): { scores: MultiAgentScores; isLoading: boolean } {
  const [scores, setScores] = useState<MultiAgentScores>({});
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!agentIds.length) {
      setScores({});
      return;
    }

    const fetchScores = async () => {
      setIsLoading(true);
      try {
        const targetMonth = month || new Date();
        const monthStart = startOfMonth(targetMonth).toISOString();
        const monthEnd = endOfMonth(targetMonth).toISOString();

        const { data, error } = await supabase
          .from('call_audits')
          .select('agent_id, overall_score')
          .in('agent_id', agentIds)
          .gte('created_at', monthStart)
          .lte('created_at', monthEnd)
          .not('overall_score', 'is', null);

        if (error) throw error;

        const grouped: MultiAgentScores = {};
        agentIds.forEach((id) => (grouped[id] = { averageScore: 0, totalCalls: 0 }));

        if (data) {
          const byAgent: Record<string, number[]> = {};
          data.forEach((row) => {
            if (!byAgent[row.agent_id]) byAgent[row.agent_id] = [];
            byAgent[row.agent_id].push(row.overall_score || 0);
          });

          Object.entries(byAgent).forEach(([id, values]) => {
            const sum = values.reduce((a, b) => a + b, 0);
            grouped[id] = {
              averageScore: Math.round((sum / values.length) * 100) / 100,
              totalCalls: values.length,
            };
          });
        }

        setScores(grouped);
      } catch (err) {
        console.error('Error fetching multi-agent quality scores:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchScores();
  }, [JSON.stringify(agentIds), month?.getMonth(), month?.getFullYear()]);

  return { scores, isLoading };
}
