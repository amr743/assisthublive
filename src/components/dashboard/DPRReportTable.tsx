import { useState, useEffect } from 'react';
import { FileSpreadsheet, Download, RefreshCw, TrendingUp, TrendingDown } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { calculateSOPTotalScore } from './SOPBreakdownCard';

interface DPRData {
  id: string;
  agent_id: string;
  agent_crm_name: string;
  team_name: string;
  report_date: string;
  // Class consumption
  total_leads: number;
  class_12_plus_pct: number;
  // Referrals
  referral_leads_achieved: number;
  referral_leads_target: number;
  referral_paid_achieved: number;
  // SOP
  sop_first_call_total: number;
  sop_first_call_pct: number;
  sop_absence_total: number;
  sop_absence_pct: number;
  sop_class_interruption_total: number;
  sop_class_interruption_pct: number;
  sop_total_score: number;
  // Quality
  quality_score: number;
  total_audits: number;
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
  const [sortField, setSortField] = useState<keyof DPRData>('class_12_plus_pct');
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
        // Fall back to agent_metrics if no DPR data
        await fetchFromAgentMetrics();
        return;
      }

      if (dprData && dprData.length > 0) {
        // Deduplicate: show one row per agent with the latest/best numbers merged
        setData(deduplicateByAgent(dprData as DPRData[]));
      } else {
        // Fall back to agent_metrics
        await fetchFromAgentMetrics();
      }
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Merge multiple DPR rows for the same agent into a single row,
   * keeping the most recent non-zero value for each metric field.
   * This prevents duplicate CRM names from appearing when separate
   * imports (class_consumption, sop, referrals) create different rows.
   */
  const deduplicateByAgent = (rows: DPRData[]): DPRData[] => {
    const agentMap = new Map<string, DPRData>();

    // Rows are ordered by report_date descending, so the first occurrence
    // of each agent has the newest date.  Walk through all rows and merge
    // non-zero values into the first (latest) row for each agent.
    for (const row of rows) {
      const existing = agentMap.get(row.agent_id);
      if (!existing) {
        // Clone so we don't mutate the original array element
        agentMap.set(row.agent_id, { ...row });
      } else {
        // Merge: prefer existing (latest) non-zero values, fill zeros
        // from older rows that may have the data from a different import.
        if (!existing.total_leads && row.total_leads) existing.total_leads = row.total_leads;
        if (!existing.class_12_plus_pct && row.class_12_plus_pct) existing.class_12_plus_pct = row.class_12_plus_pct;
        if (!existing.referral_leads_achieved && row.referral_leads_achieved) existing.referral_leads_achieved = row.referral_leads_achieved;
        if (!existing.referral_leads_target && row.referral_leads_target) existing.referral_leads_target = row.referral_leads_target;
        if (!existing.referral_paid_achieved && row.referral_paid_achieved) existing.referral_paid_achieved = row.referral_paid_achieved;
        if (!existing.sop_first_call_total && row.sop_first_call_total) existing.sop_first_call_total = row.sop_first_call_total;
        if (!existing.sop_first_call_pct && row.sop_first_call_pct) existing.sop_first_call_pct = row.sop_first_call_pct;
        if (!existing.sop_absence_total && row.sop_absence_total) existing.sop_absence_total = row.sop_absence_total;
        if (!existing.sop_absence_pct && row.sop_absence_pct) existing.sop_absence_pct = row.sop_absence_pct;
        if (!existing.sop_class_interruption_total && row.sop_class_interruption_total) existing.sop_class_interruption_total = row.sop_class_interruption_total;
        if (!existing.sop_class_interruption_pct && row.sop_class_interruption_pct) existing.sop_class_interruption_pct = row.sop_class_interruption_pct;
        if (!existing.sop_total_score && row.sop_total_score) existing.sop_total_score = row.sop_total_score;
        if (!existing.quality_score && row.quality_score) existing.quality_score = row.quality_score;
        if (!existing.total_audits && row.total_audits) existing.total_audits = row.total_audits;
      }
    }

    return Array.from(agentMap.values());
  };

  const fetchFromAgentMetrics = async () => {
    // Fetch from agent_metrics and profiles as fallback
    const { data: metricsData } = await supabase
      .from('agent_metrics')
      .select('*');

    const { data: profiles } = await supabase
      .from('profiles')
      .select('user_id, name, crm_name, team_id');

    const { data: teams } = await supabase
      .from('teams')
      .select('id, name');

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
        sop_first_call_total: m.sop_first_call_total || 0,
        sop_first_call_pct: Number(m.sop_first_call_ontime_pct) || 0,
        sop_absence_total: m.sop_absence_total || 0,
        sop_absence_pct: Number(m.sop_absence_ontime_pct) || 0,
        sop_class_interruption_total: m.sop_class_interruption_total || 0,
        sop_class_interruption_pct: Number(m.sop_class_interruption_ontime_pct) || 0,
        sop_total_score: sopTotal,
        quality_score: Number(m.quality_score_avg) || 0,
        total_audits: m.total_audits || 0,
      };
    });

  // Filter by agentIds if provided
    const filteredData = agentIds && agentIds.length > 0
      ? dprData.filter(d => agentIds.includes(d.agent_id))
      : dprData;

    setData(deduplicateByAgent(filteredData));
  };

  const handleSort = (field: keyof DPRData) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const sortedData = [...data].sort((a, b) => {
    const aVal = a[sortField] ?? 0;
    const bVal = b[sortField] ?? 0;
    if (sortDirection === 'asc') {
      return aVal > bVal ? 1 : -1;
    }
    return aVal < bVal ? 1 : -1;
  });

  const getScoreColor = (score: number, target: number = 80) => {
    if (score >= target) return 'text-emerald-500';
    if (score >= target * 0.85) return 'text-amber-500';
    return 'text-destructive';
  };

  const getRefConversionRate = (achieved: number, target: number) => {
    if (target === 0) return 0;
    return Math.round((achieved / target) * 100);
  };

  const exportToCSV = () => {
    const headers = [
      'Agent', 'Team', 'Class 12+%', 'Total Leads', 'Ref Achieved', 'Ref Target', 
      'Ref Conv%', 'SOP FC%', 'SOP Abs%', 'SOP CI%', 'SOP Total', 'Quality'
    ];
    
    const rows = sortedData.map(d => [
      d.agent_crm_name,
      d.team_name,
      d.class_12_plus_pct,
      d.total_leads,
      d.referral_leads_achieved,
      d.referral_leads_target,
      getRefConversionRate(d.referral_leads_achieved, d.referral_leads_target),
      d.sop_first_call_pct,
      d.sop_absence_pct,
      d.sop_class_interruption_pct,
      d.sop_total_score,
      d.quality_score
    ]);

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
              <RefreshCw className="h-4 w-4 mr-1" />
              Refresh
            </Button>
            {showExport && (
              <Button variant="outline" size="sm" onClick={exportToCSV}>
                <Download className="h-4 w-4 mr-1" />
                Export CSV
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
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => handleSort('class_12_plus_pct')}
                  >
                    Class 12+%
                    {sortField === 'class_12_plus_pct' && (sortDirection === 'desc' ? ' ↓' : ' ↑')}
                  </TableHead>
                  <TableHead>Conv. Rate</TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => handleSort('referral_leads_achieved')}
                  >
                    Referrals
                    {sortField === 'referral_leads_achieved' && (sortDirection === 'desc' ? ' ↓' : ' ↑')}
                  </TableHead>
                  <TableHead>SOP FC</TableHead>
                  <TableHead>SOP ABS</TableHead>
                  <TableHead>SOP CI</TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => handleSort('sop_total_score')}
                  >
                    SOP Score
                    {sortField === 'sop_total_score' && (sortDirection === 'desc' ? ' ↓' : ' ↑')}
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => handleSort('quality_score')}
                  >
                    Quality
                    {sortField === 'quality_score' && (sortDirection === 'desc' ? ' ↓' : ' ↑')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedData.map((row) => {
                  const refConv = getRefConversionRate(row.referral_leads_achieved, row.referral_leads_target);
                  
                  // Calculate on-time counts from percentage and total
                  const sopFCOnTime = Math.round(row.sop_first_call_total * (row.sop_first_call_pct / 100));
                  const sopAbsOnTime = Math.round(row.sop_absence_total * (row.sop_absence_pct / 100));
                  const sopCIOnTime = Math.round(row.sop_class_interruption_total * (row.sop_class_interruption_pct / 100));
                  
                  return (
                    <TableRow key={row.id}>
                      <TableCell className="sticky left-0 bg-background z-10 font-medium">
                        <div className="text-amber-500 font-medium">{row.agent_crm_name}</div>
                      </TableCell>
                      <TableCell>
                        <span className="text-amber-500 font-medium">
                          {row.class_12_plus_pct.toFixed(1)}%
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className={cn("font-medium", refConv >= 50 ? 'text-foreground' : 'text-muted-foreground')}>
                          {refConv}%
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium">
                          {row.referral_leads_achieved}
                        </span>
                      </TableCell>
                      {/* SOP shown as fraction: on-time/total */}
                      <TableCell>
                        <span className={cn("font-mono text-sm", getScoreColor(row.sop_first_call_pct, 85))}>
                          {sopFCOnTime}/{row.sop_first_call_total}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className={cn("font-mono text-sm", getScoreColor(row.sop_absence_pct, 85))}>
                          {sopAbsOnTime}/{row.sop_absence_total}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className={cn("font-mono text-sm", getScoreColor(row.sop_class_interruption_pct, 85))}>
                          {sopCIOnTime}/{row.sop_class_interruption_total}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className={cn("font-bold", getScoreColor(row.sop_total_score, 85))}>
                          {row.sop_total_score.toFixed(1)}%
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className={cn("font-medium", getScoreColor(row.quality_score, 80))}>
                          {row.quality_score > 0 ? `${row.quality_score.toFixed(0)}%` : '-'}
                        </span>
                        {row.total_audits > 0 && (
                          <div className="text-xs text-muted-foreground">{row.total_audits} audits</div>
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
      </CardContent>
    </Card>
  );
}
