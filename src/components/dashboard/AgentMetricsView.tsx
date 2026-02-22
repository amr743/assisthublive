import { useState, useEffect } from 'react';
import { FileSpreadsheet, FileText, ArrowRight, Target, Ticket, BarChart3 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { DPRReportTable } from './DPRReportTable';
import { cn } from '@/lib/utils';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  progress?: number;
  className?: string;
}

function MetricCard({ title, value, subtitle, progress, className }: MetricCardProps) {
  return (
    <Card className={cn("bg-card border-border", className)}>
      <CardContent className="pt-6">
        <p className="text-sm text-muted-foreground uppercase tracking-wide">{title}</p>
        <div className="mt-2">
          <span className="text-3xl font-bold text-amber-500">{value}</span>
        </div>
        {progress !== undefined && (
          <Progress value={progress} className="h-1.5 mt-3 bg-muted" />
        )}
        {subtitle && <p className="text-xs text-muted-foreground mt-2">{subtitle}</p>}
      </CardContent>
    </Card>
  );
}

interface ActionCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  onClick?: () => void;
}

function ActionCard({ title, description, icon, onClick }: ActionCardProps) {
  return (
    <Card 
      className="bg-card border-border cursor-pointer hover:bg-muted/50 transition-colors"
      onClick={onClick}
    >
      <CardContent className="pt-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-amber-500/20 flex items-center justify-center text-amber-500">
            {icon}
          </div>
          <div>
            <p className="font-medium">{title}</p>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
        </div>
        <ArrowRight className="h-5 w-5 text-muted-foreground" />
      </CardContent>
    </Card>
  );
}

interface TicketCount {
  openCoaching: number;
  myRequests: number;
}

export function AgentMetricsView() {
  const { user, profile, role } = useAuth();
  const [metrics, setMetrics] = useState<{
    avgClassConsumption: number;
    sopCompliance: number;
    utilizationScore: number;
    totalLeads: number;
    targetClassConsumption: number;
  } | null>(null);
  const [ticketCounts, setTicketCounts] = useState<TicketCount>({ openCoaching: 0, myRequests: 0 });

  useEffect(() => {
    if (user) {
      fetchMetrics();
      fetchTicketCounts();
    }
  }, [user]);

  const fetchMetrics = async () => {
    if (!user) return;

    // Fetch agent_metrics
    const { data: metricsData } = await supabase
      .from('agent_metrics')
      .select('*')
      .eq('user_id', user.id)
      .order('period_end', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (metricsData) {
      const firstCallPct = Number(metricsData.sop_first_call_ontime_pct) || 0;
      const absencePct = Number(metricsData.sop_absence_ontime_pct) || 0;
      const ciPct = Number(metricsData.sop_class_interruption_ontime_pct) || 0;
      
      // Average SOP compliance
      const avgSOP = (firstCallPct + absencePct + ciPct) / 3;

      const utilizationScore = await fetchUserUtilization(metricsData.period_start, metricsData.period_end);

      setMetrics({
        avgClassConsumption: Number(metricsData.class_12_plus_pct) || 0,
        sopCompliance: avgSOP,
        utilizationScore,
        totalLeads: metricsData.total_leads || 0,
        targetClassConsumption: 5, // Target threshold
      });
    } else {
      const utilizationScore = await fetchUserUtilization();

      setMetrics({
        avgClassConsumption: 0,
        sopCompliance: 0,
        utilizationScore,
        totalLeads: 0,
        targetClassConsumption: 5,
      });
    }
  };

  const fetchUserUtilization = async (periodStart?: string, periodEnd?: string) => {
    if (!user) return 0;

    const nowIso = new Date().toISOString();
    const shiftStart = periodStart || new Date(new Date().setHours(0, 0, 0, 0)).toISOString();
    const shiftEnd = periodEnd && new Date(periodEnd) < new Date(nowIso) ? periodEnd : nowIso;
    const totalShiftSeconds = Math.max(1, Math.round((new Date(shiftEnd).getTime() - new Date(shiftStart).getTime()) / 1000));

    const { data: historyRows } = await supabase
      .from('user_status_history')
      .select('status, started_at, ended_at')
      .eq('user_id', user.id)
      .gte('started_at', shiftStart);

    const productiveAuxSeconds = (historyRows || []).reduce((sum, row) => {
      if (!['coaching', 'management_activity'].includes(row.status)) return sum;

      const startedAt = new Date(row.started_at).getTime();
      const endedAt = new Date(row.ended_at || nowIso).getTime();
      const boundedStart = Math.max(startedAt, new Date(shiftStart).getTime());
      const boundedEnd = Math.min(endedAt, new Date(shiftEnd).getTime());
      if (boundedEnd <= boundedStart) return sum;

      return sum + Math.round((boundedEnd - boundedStart) / 1000);
    }, 0);

    return Math.round((Math.min(productiveAuxSeconds, totalShiftSeconds) / totalShiftSeconds) * 100);
  };

  const fetchTicketCounts = async () => {
    if (!user) return;
    
    const { data: coachingTickets } = await supabase
      .from('coaching_tickets')
      .select('id, status')
      .eq('agent_id', user.id)
      .neq('status', 'completed');

    const { data: myTickets } = await supabase
      .from('tickets')
      .select('id, status')
      .eq('submitted_by', user.id)
      .in('status', ['open', 'in_progress']);

    setTicketCounts({
      openCoaching: coachingTickets?.length || 0,
      myRequests: myTickets?.length || 0,
    });
  };

  const handleGenerateReview = () => {
    // Navigate to review generation or trigger function
    console.log('Generate review');
  };

  const handleExportExcel = () => {
    // Trigger Excel export
    console.log('Export Excel');
  };

  if (!metrics) return <div className="text-muted-foreground">Loading metrics...</div>;

  // Determine display name
  const displayName = profile?.crm_name || profile?.name || 'Agent';
  const displayRole = role?.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'Agent';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground uppercase tracking-wide">
            Learning Partner Performance
          </h1>
          <p className="text-muted-foreground">
            {displayName} • <span className="text-amber-500">{displayRole}</span>
          </p>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="AVG CLASS CONSUMPTION"
          value={`${metrics.avgClassConsumption.toFixed(1)}%`}
          subtitle={`Target: ${metrics.targetClassConsumption}%`}
          progress={Math.min(metrics.avgClassConsumption * 10, 100)}
        />
        <MetricCard
          title="SOP COMPLIANCE"
          value={`${metrics.sopCompliance.toFixed(1)}%`}
          subtitle="Average across all SOPs"
          progress={metrics.sopCompliance}
        />
        <MetricCard
          title="UTILIZATION SCORE"
          value={`${metrics.utilizationScore}%`}
          subtitle="Productive AUX time / shift time"
          progress={metrics.utilizationScore}
        />
      </div>

      {/* Ticket Counts */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Open Coaching Tickets</CardTitle>
            <div className="h-8 w-8 rounded-lg bg-amber-500/20 flex items-center justify-center text-amber-500">
              <Target className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{ticketCounts.openCoaching}</div>
            <p className="text-xs text-muted-foreground">Pending coaching sessions</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">My Request Tickets</CardTitle>
            <div className="h-8 w-8 rounded-lg bg-primary/20 flex items-center justify-center text-primary">
              <Ticket className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{ticketCounts.myRequests}</div>
            <p className="text-xs text-muted-foreground">Open escalations & requests</p>
          </CardContent>
        </Card>
      </div>

      {/* DPR Report - Agent's own data */}
      {user && (
        <DPRReportTable 
          title="My DPR Report"
          description="Your personal performance metrics"
          showExport={false}
          agentIds={[user.id]}
        />
      )}
    </div>
  );
}
