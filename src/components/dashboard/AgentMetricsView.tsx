import { useState, useEffect } from 'react';
import { FileSpreadsheet, FileText, ArrowLeft, Target, Ticket, BarChart3, BookOpen, ClipboardCheck, Award } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { DPRReportTable } from './DPRReportTable';
import { DPRRecord, MetricType, ClassConsumptionTable, SOPTable, ReferralsTable, IURTable } from './MetricDetailDialog';
import { WeightedKPIScoreCard } from './WeightedKPIScoreCard';
import { calculateWeightedKPI, getReferralAchievementRate } from '@/lib/kpiCalculations';
import { useKPITargets } from '@/hooks/useKPITargets';
import { cn } from '@/lib/utils';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  progress?: number;
  className?: string;
  onClick?: () => void;
  icon?: React.ReactNode;
}

function MetricCard({ title, value, subtitle, progress, className, onClick, icon }: MetricCardProps) {
  return (
    <Card 
      className={cn("bg-card border-border", onClick && "cursor-pointer hover:bg-muted/50 transition-colors", className)}
      onClick={onClick}
    >
      <CardContent className="pt-6">
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm text-muted-foreground uppercase tracking-wide">{title}</p>
          {icon && <div className="h-6 w-6 text-muted-foreground">{icon}</div>}
        </div>
        <div>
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
  const { config: kpiConfig } = useKPITargets();
  const [metrics, setMetrics] = useState<{
    avgClassConsumption: number;
    sopCompliance: number;
    totalLeads: number;
    targetClassConsumption: number;
    iurPct: number;
    referralRate: number;
  } | null>(null);
  const [ticketCounts, setTicketCounts] = useState<TicketCount>({ openCoaching: 0, myRequests: 0 });
  const [selfScores, setSelfScores] = useState({ productivity: 0, conformance: 0, utilization: -1 });
  const [activeView, setActiveView] = useState<'dpr' | MetricType>('dpr');
  const [dprData, setDprData] = useState<DPRRecord[]>([]);

  useEffect(() => {
    if (user) {
      fetchMetrics();
      fetchTicketCounts();
      fetchSelfScores();
      fetchDPRForDialog();
    }
  }, [user]);

  // Compute IUR from dpr_reports data (not agent_metrics)
  useEffect(() => {
    if (dprData.length > 0) {
      const iur = dprData[0].iur_class_coverage_rate || dprData[0].iur_achievement_pct || 0;
      setMetrics(prev => prev ? { ...prev, iurPct: iur } : prev);
    }
  }, [dprData]);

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
        class_0_pct: Number(d.class_0_pct) || 0,
        class_1_plus_pct: Number(d.class_1_plus_pct) || 0,
        class_2_plus_pct: Number(d.class_2_plus_pct) || 0,
        class_3_plus_pct: Number(d.class_3_plus_pct) || 0,
        class_4_plus_pct: Number(d.class_4_plus_pct) || 0,
        class_5_plus_pct: Number(d.class_5_plus_pct) || 0,
        class_6_plus_pct: Number(d.class_6_plus_pct) || 0,
        class_7_plus_pct: Number(d.class_7_plus_pct) || 0,
        class_8_plus_pct: Number(d.class_8_plus_pct) || 0,
        class_9_plus_pct: Number(d.class_9_plus_pct) || 0,
        class_10_plus_pct: Number(d.class_10_plus_pct) || 0,
        class_11_plus_pct: Number(d.class_11_plus_pct) || 0,
        class_12_plus_pct: Number(d.class_12_plus_pct) || 0,
        referral_leads_target: d.referral_leads_target || 0,
        referral_leads_achieved: d.referral_leads_achieved || 0,
        referral_paid_target: d.referral_paid_target || 0,
        referral_paid_achieved: d.referral_paid_achieved || 0,
        referral_leads_gap: d.referral_leads_gap || 0,
        referral_paid_gap: d.referral_paid_gap || 0,
        referral_submissions: (d as any).referral_submissions || 0,
        referral_show_up: (d as any).referral_show_up || 0,
        referral_paid_count: (d as any).referral_paid_count || 0,
        sop_first_call_total: d.sop_first_call_total || 0,
        sop_first_call_pct: Number(d.sop_first_call_pct) || 0,
        sop_absence_total: d.sop_absence_total || 0,
        sop_absence_pct: Number(d.sop_absence_pct) || 0,
        sop_class_interruption_total: d.sop_class_interruption_total || 0,
        sop_class_interruption_pct: Number(d.sop_class_interruption_pct) || 0,
        sop_total_score: Number(d.sop_total_score) || 0,
        sop_iur_feedback_total: d.sop_iur_feedback_total || 0,
        sop_iur_feedback_pct: Number(d.sop_iur_feedback_pct) || 0,
        sop_iur_invitation_total: d.sop_iur_invitation_total || 0,
        sop_iur_invitation_pct: Number(d.sop_iur_invitation_pct) || 0,
        sop_monthly_1_7_total: d.sop_monthly_1_7_total || 0,
        sop_monthly_1_7_pct: Number(d.sop_monthly_1_7_pct) || 0,
        sop_monthly_8_11_total: d.sop_monthly_8_11_total || 0,
        sop_monthly_8_11_pct: Number(d.sop_monthly_8_11_pct) || 0,
        sop_monthly_12_plus_total: d.sop_monthly_12_plus_total || 0,
        sop_monthly_12_plus_pct: Number(d.sop_monthly_12_plus_pct) || 0,
        sop_total_count: d.sop_total_count || 0,
        sop_avg_ontime_pct: Number(d.sop_avg_ontime_pct) || 0,
        sop_rank_in_team: d.sop_rank_in_team || 0,
        iur_achievement_pct: Number(d.iur_achievement_pct) || 0,
        iur_total_students: d.iur_total_students || 0,
        iur_booked_students: d.iur_booked_students || 0,
        iur_booked_rate: Number(d.iur_booked_rate) || 0,
        iur_attended_students: d.iur_attended_students || 0,
        iur_attended_rate: Number(d.iur_attended_rate) || 0,
        iur_coverage_rate: Number(d.iur_coverage_rate) || 0,
        iur_total_classes: d.iur_total_classes || 0,
        iur_booked_classes: d.iur_booked_classes || 0,
        iur_class_booked_rate: Number(d.iur_class_booked_rate) || 0,
        iur_attended_classes: d.iur_attended_classes || 0,
        iur_class_attended_rate: Number(d.iur_class_attended_rate) || 0,
        iur_absent_classes: d.iur_absent_classes || 0,
        iur_class_coverage_rate: Number(d.iur_class_coverage_rate) || 0,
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
      const refRate = metricsData.referral_paid_target && metricsData.referral_paid_target > 0
        ? ((metricsData.referral_paid_achieved || 0) / metricsData.referral_paid_target) * 100
        : 0;
      setMetrics({
        avgClassConsumption: Number(metricsData.class_12_plus_pct) || 0,
        sopCompliance: avgSOP,
        totalLeads: metricsData.total_leads || 0,
        targetClassConsumption: 73,
        iurPct: Number(metricsData.iur_achievement_pct) || 0,
        referralRate: refRate,
      });
    } else {
      setMetrics({ avgClassConsumption: 0, sopCompliance: 0, totalLeads: 0, targetClassConsumption: 73, iurPct: 0, referralRate: 0 });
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

  const viewLabels: Record<MetricType, string> = {
    class_consumption: 'Class Consumption Report',
    sop: 'SOP Report',
    referrals: 'Referral Report',
    iur: 'IUR Achievement Report',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground uppercase tracking-wide">Learning Partner Performance</h1>
          <p className="text-muted-foreground">{displayName} • <span className="text-amber-500">{displayRole}</span></p>
        </div>
      </div>

      {/* Metric Squares - always visible */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="IUR ACHIEVEMENT"
          value={`${metrics.iurPct.toFixed(1)}%`}
          subtitle="Click for IUR breakdown"
          progress={Math.min((metrics.iurPct / 40) * 100, 100)}
          onClick={() => setActiveView(activeView === 'iur' ? 'dpr' : 'iur')}
          icon={<BarChart3 className="h-4 w-4" />}
          className={activeView === 'iur' ? 'ring-2 ring-amber-500' : ''}
        />
        <MetricCard
          title="CLASS CONSUMPTION 12+"
          value={`${metrics.avgClassConsumption.toFixed(1)}%`}
          subtitle="Click for full breakdown"
          progress={Math.min((metrics.avgClassConsumption / 73) * 100, 100)}
          onClick={() => setActiveView(activeView === 'class_consumption' ? 'dpr' : 'class_consumption')}
          icon={<BookOpen className="h-4 w-4" />}
          className={activeView === 'class_consumption' ? 'ring-2 ring-amber-500' : ''}
        />
        <MetricCard
          title="SOP COMPLIANCE"
          value={`${metrics.sopCompliance.toFixed(1)}%`}
          subtitle="Click for SOP breakdown"
          progress={metrics.sopCompliance}
          onClick={() => setActiveView(activeView === 'sop' ? 'dpr' : 'sop')}
          icon={<ClipboardCheck className="h-4 w-4" />}
          className={activeView === 'sop' ? 'ring-2 ring-amber-500' : ''}
        />
        <MetricCard
          title="REFERRALS"
          value={`${metrics.referralRate.toFixed(0)}%`}
          subtitle="Click for referral breakdown"
          progress={Math.min(metrics.referralRate, 100)}
          onClick={() => setActiveView(activeView === 'referrals' ? 'dpr' : 'referrals')}
          icon={<Target className="h-4 w-4" />}
          className={activeView === 'referrals' ? 'ring-2 ring-amber-500' : ''}
        />
      </div>

      {/* Secondary cards row */}
      <div className="grid gap-4 md:grid-cols-4">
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
        <Card className="bg-card border-border">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground uppercase tracking-wide">COACHING TICKETS</p>
              <Target className="h-4 w-4 text-muted-foreground" />
            </div>
            <span className="text-3xl font-bold">{ticketCounts.openCoaching}</span>
            <p className="text-xs text-muted-foreground mt-2">Pending sessions</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground uppercase tracking-wide">MY TICKETS</p>
              <Ticket className="h-4 w-4 text-muted-foreground" />
            </div>
            <span className="text-3xl font-bold">{ticketCounts.myRequests}</span>
            <p className="text-xs text-muted-foreground mt-2">Open requests</p>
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
          d.quality_score || 0,
          kpiConfig
        );
        return <WeightedKPIScoreCard breakdown={breakdown} agentName={d.agent_crm_name} config={kpiConfig} />;
      })()}

      {/* Inline Report View or DPR Table */}
      {activeView !== 'dpr' ? (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>{viewLabels[activeView]}</CardTitle>
                <CardDescription>Full report breakdown</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => setActiveView('dpr')}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Back to DPR
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {activeView === 'class_consumption' && <ClassConsumptionTable data={dprData} />}
            {activeView === 'sop' && <SOPTable data={dprData} />}
            {activeView === 'referrals' && <ReferralsTable data={dprData} />}
            {activeView === 'iur' && <IURTable data={dprData} />}
          </CardContent>
        </Card>
      ) : user && (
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
