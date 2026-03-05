import { useState, useEffect } from 'react';
import { FileSpreadsheet, FileText, ArrowRight, Target, Ticket, BarChart3 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { DPRReportTable } from './DPRReportTable';
import { MetricDetailDialog, DPRRecord } from './MetricDetailDialog';
import { WeightedKPIScoreCard } from './WeightedKPIScoreCard';
import { calculateWeightedKPI, getReferralAchievementRate } from '@/lib/kpiCalculations';
import { cn } from '@/lib/utils';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  progress?: number;
  className?: string;
  onClick?: () => void;
}

function MetricCard({ title, value, subtitle, progress, className, onClick }: MetricCardProps) {
  return (
    <Card 
      className={cn("bg-card border-border", onClick && "cursor-pointer hover:bg-muted/50 transition-colors", className)}
      onClick={onClick}
    >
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

interface TicketCount {
  openCoaching: number;
  myRequests: number;
}

export function AgentMetricsView() {
  const { user, profile, role } = useAuth();
  const [metrics, setMetrics] = useState<{
    avgClassConsumption: number;
    sopCompliance: number;
    totalLeads: number;
    targetClassConsumption: number;
  } | null>(null);
  const [ticketCounts, setTicketCounts] = useState<TicketCount>({ openCoaching: 0, myRequests: 0 });
  const [selfScores, setSelfScores] = useState({ productivity: 0, conformance: 0, utilization: -1 });
  const [dialogType, setDialogType] = useState<'sop' | 'class_consumption' | 'referrals' | null>(null);
  const [dprData, setDprData] = useState<DPRRecord[]>([]);

  useEffect(() => {
    if (user) {
      fetchMetrics();
      fetchTicketCounts();
      fetchSelfScores();
      fetchDPRForDialog();
    }
  }, [user]);

  const fetchDPRForDialog = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('dpr_reports')
      .select('*')
      .eq('agent_id', user.id)
      .order('report_date', { ascending: false })
      .limit(1);
    
    if (data && data.length > 0) {
      setDprData(data.map(d => ({
        agent_crm_name: d.agent_crm_name || profile?.crm_name || profile?.name || 'Me',
        total_leads: d.total_leads || 0,
        class_1_plus_pct: Number(d.class_1_plus_pct) || 0,
        class_8_plus_pct: Number(d.class_8_plus_pct) || 0,
        class_12_plus_pct: Number(d.class_12_plus_pct) || 0,
        referral_leads_target: d.referral_leads_target || 0,
        referral_leads_achieved: d.referral_leads_achieved || 0,
        referral_paid_target: d.referral_paid_target || 0,
        referral_paid_achieved: d.referral_paid_achieved || 0,
        sop_first_call_total: d.sop_first_call_total || 0,
        sop_first_call_pct: Number(d.sop_first_call_pct) || 0,
        sop_absence_total: d.sop_absence_total || 0,
        sop_absence_pct: Number(d.sop_absence_pct) || 0,
        sop_class_interruption_total: d.sop_class_interruption_total || 0,
        sop_class_interruption_pct: Number(d.sop_class_interruption_pct) || 0,
        sop_total_score: Number(d.sop_total_score) || 0,
        iur_achievement_pct: Number(d.iur_achievement_pct) || 0,
        quality_score: Number(d.quality_score) || 0,
      })));
    }
  };

  const fetchMetrics = async () => {
    if (!user) return;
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
      const avgSOP = (firstCallPct + absencePct + ciPct) / 3;
      setMetrics({
        avgClassConsumption: Number(metricsData.class_12_plus_pct) || 0,
        sopCompliance: avgSOP,
        totalLeads: metricsData.total_leads || 0,
        targetClassConsumption: 5,
      });
    } else {
      setMetrics({ avgClassConsumption: 0, sopCompliance: 0, totalLeads: 0, targetClassConsumption: 5 });
    }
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

  const fetchSelfScores = async () => {
    if (!user) return;
    try {
      const { data: metricsRow } = await (supabase as any)
        .from('task_productivity_metrics')
        .select('productivity_score, tasks_completed, tasks_planned, tasks_on_time')
        .eq('user_id', user.id)
        .order('metric_date', { ascending: false })
        .limit(1)
        .maybeSingle();

      let productivity = 0;
      let conformance = 0;

      if (metricsRow && metricsRow.tasks_planned > 0) {
        productivity = Number(metricsRow.productivity_score) || (metricsRow.tasks_completed / metricsRow.tasks_planned) * 100;
        conformance = (metricsRow.tasks_on_time / metricsRow.tasks_planned) * 100;
      } else {
        const today = new Date().toISOString().split('T')[0];
        const { data: todayPlan } = await supabase
          .from('daily_game_plans')
          .select('id')
          .eq('user_id', user.id)
          .eq('plan_date', today)
          .maybeSingle();
        if (todayPlan) {
          const { data: tasks } = await supabase
            .from('game_plan_tasks')
            .select('status, scheduled_time, actual_start_time')
            .eq('plan_id', todayPlan.id);
          if (tasks && tasks.length > 0) {
            const completed = tasks.filter(t => t.status === 'completed').length;
            productivity = (completed / tasks.length) * 100;
            const onTime = tasks.filter(t => {
              if (!t.scheduled_time || !t.actual_start_time) return false;
              const started = new Date(t.actual_start_time);
              const startedTime = `${String(started.getHours()).padStart(2, '0')}:${String(started.getMinutes()).padStart(2, '0')}`;
              return startedTime <= t.scheduled_time;
            }).length;
            conformance = (onTime / tasks.length) * 100;
          }
        }
      }

      let utilization = -1;
      const today = new Date().toISOString().split('T')[0];
      const { data: shift } = await supabase
        .from('shift_schedules')
        .select('shift_start, shift_end')
        .eq('user_id', user.id)
        .eq('shift_date', today)
        .maybeSingle();
      if (shift) {
        const [startH, startM] = shift.shift_start.split(':').map(Number);
        const [endH, endM] = shift.shift_end.split(':').map(Number);
        const shiftMinutes = (endH * 60 + endM) - (startH * 60 + startM);
        if (shiftMinutes > 0) {
          const { data: statusData } = await (supabase as any)
            .from('user_status')
            .select('status, status_started_at')
            .eq('user_id', user.id)
            .maybeSingle();
          const productiveStatuses = ['available', 'coaching', 'management_activity'];
          if (statusData && productiveStatuses.includes(statusData.status)) {
            const now = new Date();
            const shiftStart = new Date();
            shiftStart.setHours(startH, startM, 0, 0);
            const elapsedMinutes = Math.max(0, (now.getTime() - shiftStart.getTime()) / 60000);
            utilization = Math.min(100, (elapsedMinutes / shiftMinutes) * 100 * 0.7);
          } else {
            utilization = 0;
          }
        }
      }
      setSelfScores({ productivity, conformance, utilization });
    } catch (err) {
      console.error('Error fetching self scores:', err);
    }
  };

  if (!metrics) return <div className="text-muted-foreground">Loading metrics...</div>;

  const displayName = profile?.crm_name || profile?.name || 'Agent';
  const displayRole = role?.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'Agent';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground uppercase tracking-wide">Learning Partner Performance</h1>
          <p className="text-muted-foreground">{displayName} • <span className="text-amber-500">{displayRole}</span></p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          title="AVG CLASS CONSUMPTION"
          value={`${metrics.avgClassConsumption.toFixed(1)}%`}
          subtitle={`Target: ${metrics.targetClassConsumption}%`}
          progress={Math.min(metrics.avgClassConsumption * 10, 100)}
          onClick={() => setDialogType('class_consumption')}
        />
        <MetricCard
          title="SOP COMPLIANCE"
          value={`${metrics.sopCompliance.toFixed(1)}%`}
          subtitle="Click for full SOP breakdown"
          progress={metrics.sopCompliance}
          onClick={() => setDialogType('sop')}
        />
        <MetricCard
          title="PRODUCTIVITY"
          value={`${selfScores.productivity.toFixed(0)}%`}
          subtitle="Tasks completed / total"
          progress={selfScores.productivity}
        />
        <MetricCard
          title="CONFORMANCE"
          value={`${selfScores.conformance.toFixed(0)}%`}
          subtitle="Tasks started on time"
          progress={selfScores.conformance}
        />
        <MetricCard
          title="UTILIZATION"
          value={selfScores.utilization < 0 ? 'N/A' : `${selfScores.utilization.toFixed(0)}%`}
          subtitle={selfScores.utilization < 0 ? 'No shift schedule' : 'Productive time / shift'}
          progress={selfScores.utilization < 0 ? 0 : selfScores.utilization}
        />
      </div>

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

      {/* Weighted KPI Breakdown */}
      {dprData.length > 0 && (() => {
        const d = dprData[0];
        const refRate = getReferralAchievementRate(d.referral_paid_achieved, d.referral_paid_target);
        const breakdown = calculateWeightedKPI(
          d.iur_achievement_pct || 0,
          d.sop_total_score,
          d.class_12_plus_pct,
          refRate,
          d.quality_score || 0
        );
        return <WeightedKPIScoreCard breakdown={breakdown} agentName={d.agent_crm_name} />;
      })()}

      {user && (
        <DPRReportTable 
          title="My DPR Report"
          description="Your personal performance metrics"
          showExport={false}
          agentIds={[user.id]}
        />
      )}

      <MetricDetailDialog
        open={dialogType !== null}
        onOpenChange={(open) => !open && setDialogType(null)}
        type={dialogType || 'sop'}
        data={dprData}
      />
    </div>
  );
}
