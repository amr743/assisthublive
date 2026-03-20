import { useEffect, useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { TrendingUp, TrendingDown, CalendarIcon, BarChart3, ArrowUp, ArrowDown, Minus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { format, subDays, subMonths, startOfWeek, startOfMonth, startOfQuarter, parseISO } from 'date-fns';
import { calculateWeightedKPI, DEFAULT_KPI_CONFIG } from '@/lib/kpiCalculations';
import { cn } from '@/lib/utils';

type KPIType = 'overall' | 'iur' | 'sop' | 'class_consumption' | 'referrals' | 'quality';
type DateRange = 'week' | 'month' | 'quarter' | 'custom';

interface DPRRow {
  agent_id: string;
  agent_crm_name: string | null;
  report_date: string;
  iur_achievement_pct: number | null;
  iur_class_coverage_rate: number | null;
  sop_total_score: number | null;
  sop_first_call_pct: number | null;
  sop_absence_pct: number | null;
  sop_class_interruption_pct: number | null;
  sop_avg_ontime_pct: number | null;
  class_12_plus_pct: number | null;
  referral_paid_achieved: number | null;
  referral_paid_target: number | null;
  quality_score: number | null;
  weighted_kpi_score: number | null;
}

interface ChartPoint {
  date: string;
  [agentKey: string]: string | number | undefined;
}

const KPI_OPTIONS: { value: KPIType; label: string }[] = [
  { value: 'overall', label: 'Overall KPI Score' },
  { value: 'iur', label: 'IUR Achievement' },
  { value: 'sop', label: 'SOP Compliance' },
  { value: 'class_consumption', label: 'Class Consumption 12+' },
  { value: 'referrals', label: 'Referral Achievement' },
  { value: 'quality', label: 'Quality Score' },
];

const AGENT_COLORS = [
  'hsl(220, 70%, 50%)',
  'hsl(340, 75%, 55%)',
  'hsl(142, 71%, 45%)',
  'hsl(43, 96%, 46%)',
  'hsl(262, 83%, 58%)',
  'hsl(12, 76%, 61%)',
  'hsl(187, 72%, 43%)',
  'hsl(326, 78%, 60%)',
  'hsl(38, 92%, 50%)',
  'hsl(199, 89%, 48%)',
];

function getKPIValue(row: DPRRow, kpiType: KPIType): number {
  switch (kpiType) {
    case 'overall':
      return row.weighted_kpi_score ?? 0;
    case 'iur':
      return row.iur_achievement_pct ?? row.iur_class_coverage_rate ?? 0;
    case 'sop':
      return row.sop_total_score ?? row.sop_avg_ontime_pct ?? 0;
    case 'class_consumption':
      return row.class_12_plus_pct ?? 0;
    case 'referrals': {
      const achieved = row.referral_paid_achieved ?? 0;
      const target = row.referral_paid_target ?? 0;
      return target > 0 ? Math.min(100, (achieved / target) * 100) : 0;
    }
    case 'quality':
      return row.quality_score ?? 0;
    default:
      return 0;
  }
}

function getKPIUnit(kpiType: KPIType): string {
  return '%';
}

export function KPITargetTrendsChart() {
  const { user, role } = useAuth();
  const [dprData, setDprData] = useState<DPRRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [kpiType, setKpiType] = useState<KPIType>('overall');
  const [dateRange, setDateRange] = useState<DateRange>('month');
  const [customStart, setCustomStart] = useState<Date | undefined>();
  const [customEnd, setCustomEnd] = useState<Date | undefined>();
  const [selectedAgent, setSelectedAgent] = useState<string>('all');

  // Compute date bounds
  const dateBounds = useMemo(() => {
    const now = new Date();
    if (dateRange === 'custom' && customStart && customEnd) {
      return { start: format(customStart, 'yyyy-MM-dd'), end: format(customEnd, 'yyyy-MM-dd') };
    }
    switch (dateRange) {
      case 'week':
        return { start: format(subDays(now, 7), 'yyyy-MM-dd'), end: format(now, 'yyyy-MM-dd') };
      case 'quarter':
        return { start: format(subMonths(now, 3), 'yyyy-MM-dd'), end: format(now, 'yyyy-MM-dd') };
      case 'month':
      default:
        return { start: format(subMonths(now, 1), 'yyyy-MM-dd'), end: format(now, 'yyyy-MM-dd') };
    }
  }, [dateRange, customStart, customEnd]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        let teamMemberIds: string[] | null = null;

        // TLs see their team; admins/managers see all
        if (role === 'team_leader' && user?.id) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('team_id')
            .eq('user_id', user.id)
            .single();

          if (profile?.team_id) {
            const { data: members } = await supabase.rpc('get_team_member_ids', { _team_id: profile.team_id });
            if (members) teamMemberIds = members as string[];
          }
        }

        let query = supabase
          .from('dpr_reports')
          .select('agent_id, agent_crm_name, report_date, iur_achievement_pct, iur_class_coverage_rate, sop_total_score, sop_first_call_pct, sop_absence_pct, sop_class_interruption_pct, sop_avg_ontime_pct, class_12_plus_pct, referral_paid_achieved, referral_paid_target, quality_score, weighted_kpi_score')
          .gte('report_date', dateBounds.start)
          .lte('report_date', dateBounds.end)
          .order('report_date', { ascending: true });

        if (teamMemberIds && teamMemberIds.length > 0) {
          query = query.in('agent_id', teamMemberIds);
        }

        const { data, error } = await query;
        if (error) throw error;
        setDprData((data as DPRRow[]) || []);
      } catch (err) {
        console.error('Failed to load KPI trends:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [dateBounds.start, dateBounds.end, user?.id, role]);

  // Extract unique agents
  const agents = useMemo(() => {
    const map = new Map<string, string>();
    dprData.forEach(r => {
      if (!map.has(r.agent_id)) {
        map.set(r.agent_id, r.agent_crm_name || r.agent_id.slice(0, 8));
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [dprData]);

  // Build chart data
  const chartData = useMemo(() => {
    const filtered = selectedAgent === 'all'
      ? dprData
      : dprData.filter(r => r.agent_id === selectedAgent);

    const dateMap = new Map<string, ChartPoint>();

    filtered.forEach(row => {
      const dateKey = row.report_date;
      if (!dateMap.has(dateKey)) {
        dateMap.set(dateKey, { date: format(parseISO(dateKey), 'dd MMM') });
      }
      const point = dateMap.get(dateKey)!;
      const agentLabel = row.agent_crm_name || row.agent_id.slice(0, 8);
      const value = getKPIValue(row, kpiType);
      point[agentLabel] = Math.round(value * 100) / 100;
    });

    return Array.from(dateMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [dprData, kpiType, selectedAgent]);

  // Active agent lines for chart
  const activeAgentLines = useMemo(() => {
    if (selectedAgent !== 'all') {
      const agent = agents.find(a => a.id === selectedAgent);
      return agent ? [agent.name] : [];
    }
    return agents.map(a => a.name);
  }, [agents, selectedAgent]);

  // Summary stats
  const summaryStats = useMemo(() => {
    if (!dprData.length) return null;

    const filtered = selectedAgent === 'all'
      ? dprData
      : dprData.filter(r => r.agent_id === selectedAgent);

    const values = filtered.map(r => getKPIValue(r, kpiType));
    if (!values.length) return null;

    const avg = values.reduce((s, v) => s + v, 0) / values.length;
    const best = Math.max(...values);
    const worst = Math.min(...values);

    // Trend: compare first half avg to second half avg
    const mid = Math.floor(values.length / 2);
    const firstHalf = values.slice(0, mid);
    const secondHalf = values.slice(mid);
    const firstAvg = firstHalf.length ? firstHalf.reduce((s, v) => s + v, 0) / firstHalf.length : 0;
    const secondAvg = secondHalf.length ? secondHalf.reduce((s, v) => s + v, 0) / secondHalf.length : 0;
    const trendDelta = secondAvg - firstAvg;

    return {
      avg: Math.round(avg * 100) / 100,
      best: Math.round(best * 100) / 100,
      worst: Math.round(worst * 100) / 100,
      trend: Math.round(trendDelta * 100) / 100,
      dataPoints: values.length,
    };
  }, [dprData, kpiType, selectedAgent]);

  if (loading) {
    return <Card><CardContent className="p-6"><Skeleton className="h-96 w-full" /></CardContent></Card>;
  }

  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <TrendingUp className="h-5 w-5 text-primary" />
          KPI Trends
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Date range buttons */}
          <div className="flex items-center gap-1 rounded-lg border border-border p-1">
            {(['week', 'month', 'quarter'] as DateRange[]).map(range => (
              <Button
                key={range}
                size="sm"
                variant={dateRange === range ? 'default' : 'ghost'}
                className="h-7 text-xs capitalize"
                onClick={() => setDateRange(range)}
              >
                {range}
              </Button>
            ))}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  size="sm"
                  variant={dateRange === 'custom' ? 'default' : 'ghost'}
                  className="h-7 text-xs"
                >
                  <CalendarIcon className="h-3 w-3 mr-1" />
                  Custom
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <div className="p-3 space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">Start Date</p>
                  <Calendar
                    mode="single"
                    selected={customStart}
                    onSelect={(d) => { setCustomStart(d); if (d) setDateRange('custom'); }}
                    className={cn("p-2 pointer-events-auto")}
                  />
                  <p className="text-xs font-medium text-muted-foreground">End Date</p>
                  <Calendar
                    mode="single"
                    selected={customEnd}
                    onSelect={(d) => { setCustomEnd(d); if (d) setDateRange('custom'); }}
                    className={cn("p-2 pointer-events-auto")}
                  />
                </div>
              </PopoverContent>
            </Popover>
          </div>

          {/* KPI selector */}
          <Select value={kpiType} onValueChange={(v) => setKpiType(v as KPIType)}>
            <SelectTrigger className="w-[180px] h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {KPI_OPTIONS.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Agent selector */}
          <Select value={selectedAgent} onValueChange={setSelectedAgent}>
            <SelectTrigger className="w-[180px] h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Agents</SelectItem>
              {agents.map(a => (
                <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Chart */}
        {chartData.length === 0 ? (
          <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
            No data available for the selected period.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
              <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" unit="%" />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: 8,
                  color: 'hsl(var(--foreground))',
                  fontSize: 12,
                }}
              />
              {activeAgentLines.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
              {activeAgentLines.map((agentName, i) => (
                <Line
                  key={agentName}
                  type="monotone"
                  dataKey={agentName}
                  name={agentName}
                  stroke={AGENT_COLORS[i % AGENT_COLORS.length]}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}

        {/* Summary cards */}
        {summaryStats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <SummaryCard label="Average" value={`${summaryStats.avg}%`} />
            <SummaryCard label="Best" value={`${summaryStats.best}%`} icon={<ArrowUp className="h-3.5 w-3.5 text-emerald-500" />} />
            <SummaryCard label="Worst" value={`${summaryStats.worst}%`} icon={<ArrowDown className="h-3.5 w-3.5 text-red-500" />} />
            <SummaryCard
              label="Trend"
              value={`${summaryStats.trend > 0 ? '+' : ''}${summaryStats.trend}%`}
              icon={
                summaryStats.trend > 0
                  ? <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
                  : summaryStats.trend < 0
                    ? <TrendingDown className="h-3.5 w-3.5 text-red-500" />
                    : <Minus className="h-3.5 w-3.5 text-muted-foreground" />
              }
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SummaryCard({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 px-3 py-2.5">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{label}</p>
      <div className="flex items-center gap-1.5 mt-1">
        {icon}
        <span className="text-lg font-semibold tabular-nums text-foreground">{value}</span>
      </div>
    </div>
  );
}
