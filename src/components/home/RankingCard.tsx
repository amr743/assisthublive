import { Trophy, BookOpen, Users, ArrowRightLeft, GraduationCap, ClipboardCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Skeleton } from '@/components/ui/skeleton';
import { calculateWeightedKPI, getReferralAchievementRate } from '@/lib/kpiCalculations';
import { useKPITargets } from '@/hooks/useKPITargets';
import { useReferralTargets } from '@/hooks/useReferralTargets';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

interface TopPerformer {
  category: string;
  icon: React.ReactNode;
  crmName: string | null;
  value: string | null;
}

interface RankedAgent {
  crmName: string;
  kpiScore: number;
  rank: number;
}

const rankColors = [
  'from-amber-400 to-yellow-500',
  'from-slate-300 to-slate-400',
  'from-orange-500 to-amber-600',
];

const GLOBAL_ROLES = ['admin', 'business_line_manager', 'operation_manager', 'quality', 'lnd_management'];

export function RankingCard() {
  const [performers, setPerformers] = useState<TopPerformer[]>([]);
  const [rankedAgents, setRankedAgents] = useState<RankedAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const { config: kpiConfig } = useKPITargets();
  const { targetMap: refTargetMap } = useReferralTargets();
  const { role, profile } = useAuth();

  const fetchLiveQualityMap = async (ids: string[]) => {
    if (ids.length === 0) return new Map<string, number>();
    const { data: audits } = await supabase
      .from('call_audits')
      .select('agent_id, overall_score')
      .not('overall_score', 'is', null)
      .in('agent_id', ids);
    if (!audits) return new Map<string, number>();
    const agg = new Map<string, { sum: number; count: number }>();
    for (const a of audits) {
      const cur = agg.get(a.agent_id) || { sum: 0, count: 0 };
      cur.sum += Number(a.overall_score) || 0;
      cur.count += 1;
      agg.set(a.agent_id, cur);
    }
    const result = new Map<string, number>();
    agg.forEach((v, k) => result.set(k, Math.round((v.sum / v.count) * 10) / 10));
    return result;
  };

  const fetchTopPerformers = useCallback(async () => {
    try {
      const { data: latestReport } = await supabase
        .from('dpr_reports')
        .select('report_date')
        .order('report_date', { ascending: false })
        .limit(1)
        .single();

      const reportDate = latestReport?.report_date;
      if (!reportDate) { setLoading(false); return; }

      let teamAgentIds: string[] | null = null;
      if (!GLOBAL_ROLES.includes(role) && profile?.team_id) {
        const { data: memberIds } = await supabase.rpc('get_team_member_ids', { _team_id: profile.team_id });
        if (memberIds && memberIds.length > 0) {
          teamAgentIds = memberIds as string[];
        }
      }

      let query = supabase
        .from('dpr_reports')
        .select('agent_id, agent_crm_name, class_1_plus_pct, class_12_plus_pct, referral_paid_achieved, referral_paid_target, referral_leads_achieved, total_leads, sop_average_pct, sop_total_score, iur_achievement_pct, quality_score')
        .eq('report_date', reportDate);

      if (teamAgentIds) {
        query = query.in('agent_id', teamAgentIds);
      }

      const { data: reports } = await query;
      if (!reports || reports.length === 0) { setLoading(false); return; }

      // Fetch live quality scores from call_audits (same as DPR table)
      const agentIds = Array.from(new Set(reports.map(r => r.agent_id)));
      const liveQualityMap = await fetchLiveQualityMap(agentIds);

      const agentsWithKPI = reports.map(r => {
        const refTarget = refTargetMap.get(r.agent_id);
        const paidTarget = refTarget ? refTarget.paid_target : (r.referral_paid_target ?? 0);
        const refRate = getReferralAchievementRate(r.referral_paid_achieved ?? 0, paidTarget);
        // Use live quality score from call_audits, fall back to DPR value
        const qualityScore = liveQualityMap.get(r.agent_id) ?? Number(r.quality_score) ?? 0;
        const kpi = calculateWeightedKPI(
          Number(r.iur_achievement_pct) || 0,
          Number(r.sop_total_score) || 0,
          Number(r.class_12_plus_pct) || 0,
          refRate,
          qualityScore,
          kpiConfig
        );
        return { crmName: r.agent_crm_name || 'Unknown', kpiScore: kpi.finalScore };
      }).sort((a, b) => b.kpiScore - a.kpiScore);

      setRankedAgents(agentsWithKPI.slice(0, 3).map((a, i) => ({ ...a, rank: i + 1 })));

      const topClassConsumption = reports.reduce((best, r) =>
        (Number(r.class_1_plus_pct) ?? 0) > (Number(best.class_1_plus_pct) ?? 0) ? r : best, reports[0]);
      const topReferral = reports.reduce((best, r) =>
        (r.referral_paid_achieved ?? 0) > (best.referral_paid_achieved ?? 0) ? r : best, reports[0]);
      const topConversion = reports.reduce((best, r) => {
        const rConv = (r.total_leads ?? 0) > 0 ? ((r.referral_paid_achieved ?? 0) / (r.total_leads ?? 1)) * 100 : 0;
        const bConv = (best.total_leads ?? 0) > 0 ? ((best.referral_paid_achieved ?? 0) / (best.total_leads ?? 1)) * 100 : 0;
        return rConv > bConv ? r : best;
      }, reports[0]);
      const topIUR = reports.reduce((best, r) =>
        (Number(r.iur_achievement_pct) ?? 0) > (Number(best.iur_achievement_pct) ?? 0) ? r : best, reports[0]);
      const topSOP = reports.reduce((best, r) =>
        (Number(r.sop_average_pct) ?? 0) > (Number(best.sop_average_pct) ?? 0) ? r : best, reports[0]);

      const conversionValue = (topConversion.total_leads ?? 0) > 0
        ? (((topConversion.referral_paid_achieved ?? 0) / (topConversion.total_leads ?? 1)) * 100).toFixed(1) + '%'
        : '0%';

      setPerformers([
        { category: 'Top Class Consumption', icon: <BookOpen className="h-4 w-4 text-emerald-500" />, crmName: topClassConsumption.agent_crm_name, value: `${(Number(topClassConsumption.class_1_plus_pct) ?? 0).toFixed(1)}%` },
        { category: 'Top Referral', icon: <Users className="h-4 w-4 text-blue-500" />, crmName: topReferral.agent_crm_name, value: `${topReferral.referral_paid_achieved ?? 0}` },
        { category: 'Top Conversion', icon: <ArrowRightLeft className="h-4 w-4 text-violet-500" />, crmName: topConversion.agent_crm_name, value: conversionValue },
        { category: 'Top IUR', icon: <GraduationCap className="h-4 w-4 text-amber-500" />, crmName: topIUR.agent_crm_name, value: `${(Number(topIUR.iur_achievement_pct) ?? 0).toFixed(1)}%` },
        { category: 'Top SOPs', icon: <ClipboardCheck className="h-4 w-4 text-rose-500" />, crmName: topSOP.agent_crm_name, value: `${(Number(topSOP.sop_average_pct) ?? 0).toFixed(1)}%` },
      ]);
    } catch (err) {
      console.error('Failed to fetch top performers:', err);
    } finally {
      setLoading(false);
    }
  }, [kpiConfig, refTargetMap, profile?.team_id, role]);

  // Keep a ref to the latest fetch function so realtime callbacks never go stale
  const fetchRef = useRef(fetchTopPerformers);
  useEffect(() => { fetchRef.current = fetchTopPerformers; }, [fetchTopPerformers]);

  // Initial fetch + re-fetch when dependencies change
  useEffect(() => {
    fetchTopPerformers();
  }, [fetchTopPerformers]);

  // Realtime: re-rank when dpr_reports change
  useEffect(() => {
    const channel = supabase
      .channel('ranking-dpr-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dpr_reports' }, () => {
        fetchRef.current();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const scopeLabel = GLOBAL_ROLES.includes(role) ? 'All Teams' : 'Team Ranking';

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-yellow-500" />
            Top Performers
          </span>
          <span className="text-xs font-normal text-muted-foreground">{scopeLabel}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))
        ) : (
          <>
            {rankedAgents.length > 0 && (
              <div className="space-y-2 mb-4">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Weighted KPI Ranking</p>
                <div className="space-y-2">
                    {rankedAgents.map((agent) => (
                      <div
                        key={agent.crmName}
                        className={cn(
                          "flex items-center justify-between p-3 rounded-lg border",
                          agent.rank === 1 && "bg-amber-500/10 border-amber-500/30",
                          agent.rank === 2 && "bg-muted/50 border-border",
                          agent.rank === 3 && "bg-orange-500/5 border-orange-500/20",
                          agent.rank > 3 && "bg-card border-border",
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "flex items-center justify-center h-8 w-8 rounded-full text-xs font-bold",
                            agent.rank <= 3
                              ? cn("bg-gradient-to-br text-white", rankColors[agent.rank - 1])
                              : "bg-muted text-muted-foreground"
                          )}>
                            {agent.rank}
                          </div>
                          <span className="font-semibold text-sm">{agent.crmName}</span>
                        </div>
                        <span className={cn(
                          "text-sm font-bold",
                          agent.rank <= 3 ? "text-amber-500" : "text-muted-foreground"
                        )}>{agent.kpiScore.toFixed(1)}%</span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {performers.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Category Leaders</p>
                {performers.map((p) => (
                  <div key={p.category} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {p.icon}
                      <span className="text-sm">{p.category}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-semibold text-sm text-foreground">{p.crmName ?? '--'}</span>
                      {p.value && <span className="text-xs text-muted-foreground ml-1.5">({p.value})</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {performers.length === 0 && rankedAgents.length === 0 && (
              <p className="text-sm text-muted-foreground">No performance data available yet.</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
