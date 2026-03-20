import { useState, useEffect, useCallback, useRef } from 'react';
import { FileSpreadsheet, Download, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { calculateSOPTotalScore } from './SOPBreakdownCard';
import { calculateWeightedKPI, getReferralAchievementRate, KPITargetConfig } from '@/lib/kpiCalculations';
import { useKPITargets } from '@/hooks/useKPITargets';
import { useReferralTargets } from '@/hooks/useReferralTargets';

interface DPRData {
  id: string;
  agent_id: string;
  agent_crm_name: string;
  team_name: string;
  report_date: string;
  total_leads: number;
  class_12_plus_pct: number;
  referral_leads_achieved: number;
  referral_leads_target: number;
  referral_paid_achieved: number;
  referral_paid_target: number;
  sop_total_score: number;
  sop_first_call_pct: number;
  sop_absence_pct: number;
  sop_class_interruption_pct: number;
  sop_first_call_total: number;
  sop_absence_total: number;
  sop_class_interruption_total: number;
  quality_score: number;
  total_audits: number;
  iur_achievement_pct: number;
}

interface DPRReportTableProps {
  title?: string;
  description?: string;
  showExport?: boolean;
  agentIds?: string[];
  dateRange?: { start: Date; end: Date };
}

function getOrdinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function DPRReportTable({ 
  title = "Daily Performance Review", 
  description = "Live database view of agent performance metrics",
  showExport = true,
  agentIds,
  dateRange
}: DPRReportTableProps) {
  const { user } = useAuth();
  const { config: kpiConfig } = useKPITargets();
  const { targetMap: refTargetMap } = useReferralTargets();
  const [data, setData] = useState<DPRData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sortField, setSortField] = useState<string>('rank');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const fetchRef = useRef<() => void>(() => {});

  useEffect(() => {
    fetchDPRData();
  }, [user, agentIds]);

  // Realtime: refresh DPR table when data changes
  useEffect(() => {
    const channel = supabase
      .channel('dpr-table-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dpr_reports' }, () => {
        fetchRef.current();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const fetchLiveQualityMap = async (ids?: string[]) => {
    let query = supabase
      .from('call_audits')
      .select('agent_id, overall_score')
      .not('overall_score', 'is', null);

    if (ids && ids.length > 0) {
      query = query.in('agent_id', ids);
    }

    const { data: audits, error } = await query;
    if (error || !audits) return new Map<string, { avg: number; total: number }>();

    const aggregate = new Map<string, { sum: number; total: number }>();
    for (const audit of audits) {
      if (!aggregate.has(audit.agent_id)) {
        aggregate.set(audit.agent_id, { sum: 0, total: 0 });
      }
      const current = aggregate.get(audit.agent_id)!;
      current.sum += Number(audit.overall_score) || 0;
      current.total += 1;
    }

    const result = new Map<string, { avg: number; total: number }>();
    aggregate.forEach((value, key) => {
      result.set(key, {
        avg: Math.round((value.sum / value.total) * 10) / 10,
        total: value.total,
      });
    });

    return result;
  };

  const fetchDPRData = async () => {
    if (!user) return;
    setIsLoading(true);

    try {
      let query = supabase
        .from('dpr_reports')
        .select('*')
        .order('report_date', { ascending: false });

      if (agentIds && agentIds.length > 0) {
        query = query.in('agent_id', agentIds);
      }

      if (dateRange) {
        query = query
          .gte('report_date', dateRange.start.toISOString().split('T')[0])
          .lte('report_date', dateRange.end.toISOString().split('T')[0]);
      }

      const { data: dprData, error } = await query;

      if (error) {
        console.error('Error fetching DPR data:', error);
        await fetchFromAgentMetrics();
        return;
      }

      if (dprData && dprData.length > 0) {
        const liveQualityMap = await fetchLiveQualityMap(
          Array.from(new Set(dprData.map((row) => row.agent_id)))
        );

        const seen = new Map<string, DPRData>();
        for (const row of dprData) {
          if (!seen.has(row.agent_id)) {
            const liveQuality = liveQualityMap.get(row.agent_id);
            seen.set(row.agent_id, {
              ...row,
              agent_crm_name: row.agent_crm_name || 'Unknown',
              team_name: row.team_name || 'Unknown',
              total_leads: row.total_leads || 0,
              class_12_plus_pct: Number(row.class_12_plus_pct) || 0,
              referral_leads_achieved: row.referral_leads_achieved || 0,
              referral_leads_target: row.referral_leads_target || 0,
              referral_paid_achieved: row.referral_paid_achieved || 0,
              referral_paid_target: row.referral_paid_target || 0,
              sop_total_score: Number(row.sop_total_score) || 0,
              sop_first_call_pct: Number(row.sop_first_call_pct) || 0,
              sop_absence_pct: Number(row.sop_absence_pct) || 0,
              sop_class_interruption_pct: Number(row.sop_class_interruption_pct) || 0,
              sop_first_call_total: row.sop_first_call_total || 0,
              sop_absence_total: row.sop_absence_total || 0,
              sop_class_interruption_total: row.sop_class_interruption_total || 0,
              quality_score: liveQuality?.avg ?? (Number(row.quality_score) || 0),
              total_audits: liveQuality?.total ?? (row.total_audits || 0),
              iur_achievement_pct: Number(row.iur_achievement_pct) || 0,
            } as DPRData);
          }
        }
        setData(Array.from(seen.values()));
      } else {
        await fetchFromAgentMetrics();
      }
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Keep ref updated so realtime callback uses latest closure
  useEffect(() => { fetchRef.current = fetchDPRData; });

  const fetchFromAgentMetrics = async () => {
    const { data: metricsData } = await supabase.from('agent_metrics').select('*');
    const { data: profiles } = await supabase.from('profiles').select('user_id, name, crm_name, team_id');
    const { data: teams } = await supabase.from('teams').select('id, name');

    if (!metricsData || !profiles) return;

    const qualityMap = await fetchLiveQualityMap(metricsData.map((m) => m.user_id));

    const teamMap = new Map(teams?.map(t => [t.id, t.name]) || []);
    const profileMap = new Map(profiles.map(p => [p.user_id, p]));

    const dprData: DPRData[] = metricsData.map(m => {
      const profile = profileMap.get(m.user_id);
      const teamName = profile?.team_id ? teamMap.get(profile.team_id) : 'Unknown';
      const sopTotal = calculateSOPTotalScore(
        Number(m.sop_first_call_ontime_pct) || 0,
        Number(m.sop_absence_ontime_pct) || 0,
        Number(m.sop_class_interruption_ontime_pct) || 0
      );
      const liveQuality = qualityMap.get(m.user_id);

      return {
        id: m.id,
        agent_id: m.user_id,
        agent_crm_name: profile?.crm_name || profile?.name || 'Unknown',
        team_name: teamName || 'Unknown',
        report_date: m.period_end,
        total_leads: m.total_leads || 0,
        class_12_plus_pct: Number(m.class_12_plus_pct) || 0,
        referral_leads_achieved: m.referral_leads_achieved || 0,
        referral_leads_target: m.referral_leads_target || 0,
        referral_paid_achieved: m.referral_paid_achieved || 0,
        referral_paid_target: m.referral_paid_target || 0,
        sop_total_score: sopTotal,
        sop_first_call_pct: Number(m.sop_first_call_ontime_pct) || 0,
        sop_absence_pct: Number(m.sop_absence_ontime_pct) || 0,
        sop_class_interruption_pct: Number(m.sop_class_interruption_ontime_pct) || 0,
        sop_first_call_total: m.sop_first_call_total || 0,
        sop_absence_total: m.sop_absence_total || 0,
        sop_class_interruption_total: m.sop_class_interruption_total || 0,
        quality_score: liveQuality?.avg ?? (Number(m.quality_score_avg) || 0),
        total_audits: liveQuality?.total ?? (m.total_audits || 0),
        iur_achievement_pct: Number((m as any).iur_achievement_pct) || 0,
      };
    });

    const filteredData = agentIds && agentIds.length > 0
      ? dprData.filter(d => agentIds.includes(d.agent_id))
      : dprData;

    const seen = new Map<string, DPRData>();
    for (const row of filteredData) {
      if (!seen.has(row.agent_id)) {
        seen.set(row.agent_id, row);
      }
    }
    setData(Array.from(seen.values()));
  };

  const getWeightedKPI = (row: DPRData) => {
    // Use referral_targets table target if available, fallback to dpr_reports target
    const refTarget = refTargetMap.get(row.agent_id);
    const paidTarget = refTarget ? refTarget.paid_target : row.referral_paid_target;
    const refRate = getReferralAchievementRate(row.referral_paid_achieved, paidTarget);
    return calculateWeightedKPI(
      row.iur_achievement_pct,
      row.sop_total_score,
      row.class_12_plus_pct,
      refRate,
      row.quality_score,
      kpiConfig
    );
  };

  // Save DPR snapshot to history whenever data loads
  useEffect(() => {
    if (data.length > 0 && user) {
      saveDPRSnapshot();
    }
  }, [data]);

  const saveDPRSnapshot = async () => {
    if (!user || data.length === 0) return;
    try {
      const today = new Date().toISOString().split('T')[0];
      // Check if snapshot already exists for today
      const { data: existing } = await supabase
        .from('dpr_report_history')
        .select('id')
        .eq('snapshot_date', today)
        .maybeSingle();

      const snapshotData = rankedData.map(r => ({
        agent_crm_name: r.agent_crm_name,
        rank: r.rank,
        iur_pct: r.iur_achievement_pct,
        class_12_plus_pct: r.class_12_plus_pct,
        conv_rate: r.total_leads > 0 ? Math.round((r.referral_paid_achieved / r.total_leads) * 100) : 0,
        referrals: `${r.referral_leads_achieved}/${r.referral_leads_target}`,
        sop_total: r.sop_total_score,
        quality: r.quality_score,
        weighted_kpi: r.kpiScore,
      }));

      if (existing) {
        await supabase
          .from('dpr_report_history')
          .update({
            report_data: snapshotData as any,
            agent_count: data.length,
            kpi_targets_used: kpiConfig as any,
          })
          .eq('id', existing.id);
      } else {
        await supabase
          .from('dpr_report_history')
          .insert({
            snapshot_date: today,
            report_data: snapshotData as any,
            agent_count: data.length,
            kpi_targets_used: kpiConfig as any,
            created_by: user.id,
          });
      }
    } catch (err) {
      // Silent - don't block UI for history saving
      console.error('Error saving DPR snapshot:', err);
    }
  };

  // Compute ranks based on weighted KPI (descending)
  const rankedData = (() => {
    const withKPI = data.map(row => ({ ...row, kpiScore: getWeightedKPI(row).finalScore }));
    withKPI.sort((a, b) => b.kpiScore - a.kpiScore);
    return withKPI.map((row, idx) => ({ ...row, rank: idx + 1 }));
  })();

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection(field === 'rank' ? 'asc' : 'desc');
    }
  };

  const sortedData = [...rankedData].sort((a, b) => {
    let aVal: number, bVal: number;
    if (sortField === 'rank') {
      aVal = a.rank;
      bVal = b.rank;
    } else if (sortField === 'conv_rate') {
      aVal = a.total_leads > 0 ? (a.referral_paid_achieved / a.total_leads) * 100 : 0;
      bVal = b.total_leads > 0 ? (b.referral_paid_achieved / b.total_leads) * 100 : 0;
    } else {
      aVal = (a as any)[sortField] ?? 0;
      bVal = (b as any)[sortField] ?? 0;
    }
    return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
  });

  const getScoreColor = (score: number, target: number = 80) => {
    if (score >= target) return 'text-emerald-500';
    if (score >= target * 0.85) return 'text-amber-500';
    return 'text-destructive';
  };

  const getConvRate = (paidAchieved: number, totalLeads: number) => {
    if (totalLeads === 0) return 0;
    return Math.round((paidAchieved / totalLeads) * 100);
  };

  const getRankColor = (rank: number) => {
    if (rank === 1) return 'text-amber-400 font-black';
    if (rank === 2) return 'text-slate-400 font-bold';
    if (rank === 3) return 'text-orange-600 font-bold';
    return 'text-foreground font-semibold';
  };

  const SortIndicator = ({ field }: { field: string }) => (
    sortField === field ? (sortDirection === 'desc' ? ' ↓' : ' ↑') : null
  );

  const exportToCSV = () => {
    const headers = [
      'Rank', 'Agent', 'Team', 'IUR %', 'Class 12+%', 'Conv. Rate', 'Referrals',
      'SOP Total', 'Quality', 'Overall Score'
    ];
    const rows = sortedData.map(d => {
      return [
        getOrdinal(d.rank), d.agent_crm_name, d.team_name, d.iur_achievement_pct,
        d.class_12_plus_pct, getConvRate(d.referral_paid_achieved, d.total_leads),
        `${d.referral_leads_achieved}/${d.referral_leads_target}`,
        d.sop_total_score, d.quality_score, d.kpiScore.toFixed(1)
      ];
    });
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DPR_Report_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5" />
              {title}
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={fetchDPRData}>
              <RefreshCw className="h-4 w-4 mr-1" />Refresh
            </Button>
            {showExport && (
              <Button variant="outline" size="sm" onClick={exportToCSV}>
                <Download className="h-4 w-4 mr-1" />Export CSV
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground">Loading DPR data...</div>
        ) : data.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">No DPR data available</div>
        ) : (
          <ScrollArea className="w-full">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="sticky left-0 bg-background z-10">Agent</TableHead>
                  <TableHead className="cursor-pointer hover:bg-muted/50 text-center" onClick={() => handleSort('iur_achievement_pct')}>
                    IUR %<SortIndicator field="iur_achievement_pct" />
                  </TableHead>
                  <TableHead className="cursor-pointer hover:bg-muted/50 text-center" onClick={() => handleSort('class_12_plus_pct')}>
                    Class 12+%<SortIndicator field="class_12_plus_pct" />
                  </TableHead>
                  <TableHead className="cursor-pointer hover:bg-muted/50 text-center" onClick={() => handleSort('conv_rate')}>
                    Conv. Rate<SortIndicator field="conv_rate" />
                  </TableHead>
                  <TableHead className="cursor-pointer hover:bg-muted/50 text-center" onClick={() => handleSort('referral_leads_achieved')}>
                    Referrals<SortIndicator field="referral_leads_achieved" />
                  </TableHead>
                  <TableHead className="cursor-pointer hover:bg-muted/50 text-center" onClick={() => handleSort('sop_total_score')}>
                    SOP Total<SortIndicator field="sop_total_score" />
                  </TableHead>
                  <TableHead className="cursor-pointer hover:bg-muted/50 text-center" onClick={() => handleSort('quality_score')}>
                    Quality<SortIndicator field="quality_score" />
                  </TableHead>
                  <TableHead className="cursor-pointer hover:bg-muted/50 text-center" onClick={() => handleSort('kpiScore')}>
                    Overall Score<SortIndicator field="kpiScore" />
                  </TableHead>
                  <TableHead className="cursor-pointer hover:bg-muted/50 text-center" onClick={() => handleSort('rank')}>
                    Rank<SortIndicator field="rank" />
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedData.map((row) => {
                  const convRate = getConvRate(row.referral_paid_achieved, row.total_leads);

                  return (
                    <TableRow key={row.id}>
                      <TableCell className="sticky left-0 bg-background z-10 font-medium">
                        <div className="text-amber-500 font-medium">{row.agent_crm_name}</div>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={cn("font-medium", getScoreColor(row.iur_achievement_pct, 40))}>
                          {row.iur_achievement_pct.toFixed(1)}%
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={cn("font-medium", getScoreColor(row.class_12_plus_pct, 73))}>
                          {row.class_12_plus_pct.toFixed(1)}%
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={cn("font-medium", convRate >= 50 ? 'text-foreground' : 'text-muted-foreground')}>
                          {convRate}%
                        </span>
                      </TableCell>
                      <TableCell className="text-center font-medium">
                        {row.referral_leads_achieved}/{row.referral_leads_target}
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={cn("font-bold", getScoreColor(row.sop_total_score, 85))}>
                          {row.sop_total_score.toFixed(1)}%
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={cn("font-medium", getScoreColor(row.quality_score, 85))}>
                          {row.quality_score > 0 ? `${row.quality_score.toFixed(0)}%` : '-'}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={cn("font-bold", row.kpiScore >= 90 ? 'text-emerald-500' : row.kpiScore >= 70 ? 'text-amber-500' : 'text-destructive')}>
                          {row.kpiScore.toFixed(1)}%
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={cn("text-lg", getRankColor(row.rank))}>
                          {getOrdinal(row.rank)}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        )}
        <div className="mt-3 p-3 rounded-lg bg-muted/50 text-xs text-muted-foreground">
          <strong>Rank:</strong> Based on Weighted KPI — IUR ({(kpiConfig.iurWeight * 100).toFixed(0)}%, target {kpiConfig.iurTarget}%) + SOPs ({(kpiConfig.sopWeight * 100).toFixed(0)}%, target {kpiConfig.sopTarget}%) + Class 12+ ({(kpiConfig.classWeight * 100).toFixed(0)}%, target {kpiConfig.classTarget}%) + Referrals ({(kpiConfig.referralWeight * 100).toFixed(0)}%, target {kpiConfig.referralTarget}%). Quality ≥{kpiConfig.qualityGateway}% = gateway to full score.
        </div>
      </CardContent>
    </Card>
  );
}
