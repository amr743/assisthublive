import { useState, useEffect } from 'react';
import { FileSpreadsheet, Download, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { calculateSOPTotalScore } from './SOPBreakdownCard';
import { calculateWeightedKPI, getReferralAchievementRate } from '@/lib/kpiCalculations';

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
  sop_first_call_total: number;
  sop_first_call_pct: number;
  sop_absence_total: number;
  sop_absence_pct: number;
  sop_class_interruption_total: number;
  sop_class_interruption_pct: number;
  sop_total_score: number;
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

export function DPRReportTable({ 
  title = "Daily Performance Review", 
  description = "Live database view of agent performance metrics",
  showExport = true,
  agentIds,
  dateRange
}: DPRReportTableProps) {
  const { user, role } = useAuth();
  const [data, setData] = useState<DPRData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sortField, setSortField] = useState<string>('weighted_kpi');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    fetchDPRData();
  }, [user, agentIds]);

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
        const seen = new Map<string, DPRData>();
        for (const row of dprData) {
          if (!seen.has(row.agent_id)) {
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
              sop_first_call_total: row.sop_first_call_total || 0,
              sop_first_call_pct: Number(row.sop_first_call_pct) || 0,
              sop_absence_total: row.sop_absence_total || 0,
              sop_absence_pct: Number(row.sop_absence_pct) || 0,
              sop_class_interruption_total: row.sop_class_interruption_total || 0,
              sop_class_interruption_pct: Number(row.sop_class_interruption_pct) || 0,
              sop_total_score: Number(row.sop_total_score) || 0,
              quality_score: Number(row.quality_score) || 0,
              total_audits: row.total_audits || 0,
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

  const fetchFromAgentMetrics = async () => {
    const { data: metricsData } = await supabase.from('agent_metrics').select('*');
    const { data: profiles } = await supabase.from('profiles').select('user_id, name, crm_name, team_id');
    const { data: teams } = await supabase.from('teams').select('id, name');

    if (!metricsData || !profiles) return;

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
        sop_first_call_total: m.sop_first_call_total || 0,
        sop_first_call_pct: Number(m.sop_first_call_ontime_pct) || 0,
        sop_absence_total: m.sop_absence_total || 0,
        sop_absence_pct: Number(m.sop_absence_ontime_pct) || 0,
        sop_class_interruption_total: m.sop_class_interruption_total || 0,
        sop_class_interruption_pct: Number(m.sop_class_interruption_ontime_pct) || 0,
        sop_total_score: sopTotal,
        quality_score: Number(m.quality_score_avg) || 0,
        total_audits: m.total_audits || 0,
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
    const refRate = getReferralAchievementRate(row.referral_paid_achieved, row.referral_paid_target);
    return calculateWeightedKPI(
      row.iur_achievement_pct,
      row.sop_total_score,
      row.class_12_plus_pct,
      refRate,
      row.quality_score
    );
  };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const sortedData = [...data].sort((a, b) => {
    let aVal: number, bVal: number;
    if (sortField === 'weighted_kpi') {
      aVal = getWeightedKPI(a).finalScore;
      bVal = getWeightedKPI(b).finalScore;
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

  const getRefConversionRate = (paidAchieved: number, totalLeads: number) => {
    if (totalLeads === 0) return 0;
    return Math.round((paidAchieved / totalLeads) * 100);
  };

  const SortIndicator = ({ field }: { field: string }) => (
    sortField === field ? (sortDirection === 'desc' ? ' ↓' : ' ↑') : null
  );

  const exportToCSV = () => {
    const headers = [
      'Agent', 'Team', 'IUR %', 'Class 12+%', 'Total Leads', 'Ref Achieved', 'Ref Target',
      'Ref Conv%', 'SOP FC%', 'SOP Abs%', 'SOP CI%', 'SOP Total', 'Quality', 'Weighted KPI'
    ];
    const rows = sortedData.map(d => {
      const kpi = getWeightedKPI(d);
      return [
        d.agent_crm_name, d.team_name, d.iur_achievement_pct,
        d.class_12_plus_pct, d.total_leads, d.referral_leads_achieved, d.referral_leads_target,
        getRefConversionRate(d.referral_paid_achieved, d.total_leads),
        d.sop_first_call_pct, d.sop_absence_pct, d.sop_class_interruption_pct,
        d.sop_total_score, d.quality_score, kpi.finalScore.toFixed(1)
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
                  <TableHead className="text-center">Conv. Rate</TableHead>
                  <TableHead className="cursor-pointer hover:bg-muted/50 text-center" onClick={() => handleSort('referral_leads_achieved')}>
                    Referrals<SortIndicator field="referral_leads_achieved" />
                  </TableHead>
                  <TableHead className="text-center">SOP FC</TableHead>
                  <TableHead className="text-center">SOP ABS</TableHead>
                  <TableHead className="text-center">SOP CI</TableHead>
                  <TableHead className="cursor-pointer hover:bg-muted/50 text-center" onClick={() => handleSort('sop_total_score')}>
                    SOP Score<SortIndicator field="sop_total_score" />
                  </TableHead>
                  <TableHead className="cursor-pointer hover:bg-muted/50 text-center" onClick={() => handleSort('quality_score')}>
                    Quality<SortIndicator field="quality_score" />
                  </TableHead>
                  <TableHead className="cursor-pointer hover:bg-muted/50 text-center" onClick={() => handleSort('weighted_kpi')}>
                    Weighted KPI<SortIndicator field="weighted_kpi" />
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedData.map((row) => {
                  const refConv = getRefConversionRate(row.referral_paid_achieved, row.total_leads);
                  const sopFCOnTime = Math.round(row.sop_first_call_total * (row.sop_first_call_pct / 100));
                  const sopAbsOnTime = Math.round(row.sop_absence_total * (row.sop_absence_pct / 100));
                  const sopCIOnTime = Math.round(row.sop_class_interruption_total * (row.sop_class_interruption_pct / 100));
                  const kpi = getWeightedKPI(row);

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
                        <span className={cn("font-medium", refConv >= 50 ? 'text-foreground' : 'text-muted-foreground')}>
                          {refConv}%
                        </span>
                      </TableCell>
                      <TableCell className="text-center font-medium">{row.referral_leads_achieved}</TableCell>
                      <TableCell className="text-center">
                        <span className={cn("font-mono text-sm", getScoreColor(row.sop_first_call_pct, 85))}>
                          {sopFCOnTime}/{row.sop_first_call_total}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={cn("font-mono text-sm", getScoreColor(row.sop_absence_pct, 85))}>
                          {sopAbsOnTime}/{row.sop_absence_total}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={cn("font-mono text-sm", getScoreColor(row.sop_class_interruption_pct, 85))}>
                          {sopCIOnTime}/{row.sop_class_interruption_total}
                        </span>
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
                        {row.total_audits > 0 && (
                          <div className="text-xs text-muted-foreground">{row.total_audits} audits</div>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className={cn("font-bold text-base", getScoreColor(kpi.finalScore, 70))}>
                          {kpi.finalScore.toFixed(1)}%
                        </div>
                        {!kpi.qualityGatewayPassed && row.quality_score > 0 && (
                          <div className="text-[10px] text-destructive">🔒 Capped</div>
                        )}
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
          <strong>Weighted KPI:</strong> IUR (30%, target 40%) + SOPs (35%, target 100%) + Class 12+ (20%, target 73%) + Referrals (15%, target 100%). Quality ≥85% = gateway to full score.
        </div>
      </CardContent>
    </Card>
  );
}
