import { useState, useEffect } from 'react';
import { BookOpen, Users, Award, ClipboardCheck, TrendingUp, TrendingDown, Target, Ticket } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { SOPBreakdownCard, calculateSOPTotalScore } from './SOPBreakdownCard';
import { DPRReportTable } from './DPRReportTable';
import { cn } from '@/lib/utils';

interface MetricCardProps {
  title: string;
  value: string | number;
  target?: string | number;
  icon: React.ReactNode;
  trend?: 'up' | 'down' | 'neutral';
  progress?: number;
  subtitle?: string;
  className?: string;
}

function MetricCard({ title, value, target, icon, trend, progress, subtitle, className }: MetricCardProps) {
  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
          {icon}
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-baseline gap-2">
          <div className="text-2xl font-bold">{value}</div>
          {target && <span className="text-sm text-muted-foreground">/ {target}</span>}
          {trend === 'up' && <TrendingUp className="h-4 w-4 text-emerald-500" />}
          {trend === 'down' && <TrendingDown className="h-4 w-4 text-destructive" />}
        </div>
        {progress !== undefined && (
          <Progress value={progress} className="h-2 mt-2" />
        )}
        {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
      </CardContent>
    </Card>
  );
}

interface SOPMetric {
  name: string;
  total: number;
  onTimePct: number;
}

interface TicketCount {
  openCoaching: number;
  myRequests: number;
}

export function AgentMetricsView() {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<{
    classConsumption: { totalLeads: number; class8PlusPct: number; class12PlusPct: number };
    referrals: { leadsTarget: number; leadsAchieved: number; paidTarget: number; paidAchieved: number };
    qualityScore: number;
    totalAudits: number;
    sops: SOPMetric[];
    totalSOP: number;
    avgSOPOntime: number;
    sopTotalScore: number;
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
      .single();

    // Fetch quality scores from audits
    const { data: audits } = await supabase
      .from('call_audits')
      .select('overall_score')
      .eq('agent_id', user.id)
      .not('overall_score', 'is', null);

    const avgQuality = audits && audits.length > 0
      ? Math.round(audits.reduce((sum, a) => sum + (a.overall_score || 0), 0) / audits.length)
      : 0;

    if (metricsData) {
      const firstCallPct = Number(metricsData.sop_first_call_ontime_pct) || 0;
      const absencePct = Number(metricsData.sop_absence_ontime_pct) || 0;
      const ciPct = Number(metricsData.sop_class_interruption_ontime_pct) || 0;
      
      // Calculate SOP Total Score using the formula
      const sopTotalScore = calculateSOPTotalScore(firstCallPct, absencePct, ciPct);

      setMetrics({
        classConsumption: {
          totalLeads: metricsData.total_leads || 0,
          class8PlusPct: Number(metricsData.class_8_plus_pct) || 0,
          class12PlusPct: Number(metricsData.class_12_plus_pct) || 0,
        },
        referrals: {
          leadsTarget: metricsData.referral_leads_target || 0,
          leadsAchieved: metricsData.referral_leads_achieved || 0,
          paidTarget: metricsData.referral_paid_target || 0,
          paidAchieved: metricsData.referral_paid_achieved || 0,
        },
        qualityScore: avgQuality,
        totalAudits: audits?.length || 0,
        sops: [
          { name: 'First Call', total: metricsData.sop_first_call_total || 0, onTimePct: firstCallPct },
          { name: 'Absence Warning', total: metricsData.sop_absence_total || 0, onTimePct: absencePct },
          { name: 'Class Interruption', total: metricsData.sop_class_interruption_total || 0, onTimePct: ciPct },
        ],
        totalSOP: metricsData.sop_total || 0,
        avgSOPOntime: Number(metricsData.sop_avg_ontime_pct) || 0,
        sopTotalScore,
      });
    } else {
      // Default empty metrics
      setMetrics({
        classConsumption: { totalLeads: 0, class8PlusPct: 0, class12PlusPct: 0 },
        referrals: { leadsTarget: 0, leadsAchieved: 0, paidTarget: 0, paidAchieved: 0 },
        qualityScore: avgQuality,
        totalAudits: audits?.length || 0,
        sops: [
          { name: 'First Call', total: 0, onTimePct: 0 },
          { name: 'Absence Warning', total: 0, onTimePct: 0 },
          { name: 'Class Interruption', total: 0, onTimePct: 0 },
        ],
        totalSOP: 0,
        avgSOPOntime: 0,
        sopTotalScore: 0,
      });
    }
  };

  const fetchTicketCounts = async () => {
    if (!user) return;
    
    // Fetch coaching tickets assigned to user
    const { data: coachingTickets } = await supabase
      .from('coaching_tickets')
      .select('id, status')
      .eq('agent_id', user.id)
      .neq('status', 'completed');

    // Fetch my submitted tickets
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

  if (!metrics) return <div className="text-muted-foreground">Loading metrics...</div>;

  const referralProgress = metrics.referrals.leadsTarget > 0 
    ? (metrics.referrals.leadsAchieved / metrics.referrals.leadsTarget) * 100 
    : 0;

  const getScoreColor = (score: number, target: number = 80) => {
    if (score >= target) return 'text-emerald-500';
    if (score >= target * 0.85) return 'text-amber-500';
    return 'text-destructive';
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold mb-4">My Performance</h2>
        
        {/* Main KPIs - 4 cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            title="Class Consumption"
            value={`${metrics.classConsumption.class12PlusPct}%`}
            icon={<BookOpen className="h-4 w-4" />}
            subtitle={`${metrics.classConsumption.totalLeads} total leads • ${metrics.classConsumption.class8PlusPct}% ≥8 classes`}
            progress={metrics.classConsumption.class12PlusPct}
          />
          <MetricCard
            title="Referral Submissions"
            value={metrics.referrals.leadsAchieved}
            target={metrics.referrals.leadsTarget}
            icon={<Users className="h-4 w-4" />}
            progress={referralProgress}
            subtitle={`${metrics.referrals.paidAchieved}/${metrics.referrals.paidTarget} paid conversions`}
          />
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">SOP Total Score</CardTitle>
              <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                <ClipboardCheck className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <div className={cn("text-2xl font-bold", getScoreColor(metrics.sopTotalScore, 85))}>
                  {metrics.sopTotalScore}%
                </div>
                {metrics.sopTotalScore >= 85 && <TrendingUp className="h-4 w-4 text-emerald-500" />}
                {metrics.sopTotalScore < 75 && <TrendingDown className="h-4 w-4 text-destructive" />}
              </div>
              <Progress value={metrics.sopTotalScore} className="h-2 mt-2" />
              <p className="text-xs text-muted-foreground mt-1">{metrics.totalSOP} total SOPs processed</p>
            </CardContent>
          </Card>
          <MetricCard
            title="Quality Score"
            value={`${metrics.qualityScore}%`}
            icon={<Award className="h-4 w-4" />}
            trend={metrics.qualityScore >= 80 ? 'up' : metrics.qualityScore < 70 ? 'down' : 'neutral'}
            subtitle={`Based on ${metrics.totalAudits} audited calls`}
          />
        </div>
      </div>

      {/* SOP Breakdown */}
      <SOPBreakdownCard 
        sops={metrics.sops}
        sopTotalScore={metrics.sopTotalScore}
        avgOnTimePct={metrics.avgSOPOntime}
        totalSOPs={metrics.totalSOP}
      />

      {/* Ticket Counts */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Open Coaching Tickets</CardTitle>
            <div className="h-8 w-8 rounded-lg bg-amber-100 dark:bg-amber-950 flex items-center justify-center text-amber-600">
              <Target className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{ticketCounts.openCoaching}</div>
            <p className="text-xs text-muted-foreground">Pending coaching sessions</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">My Request Tickets</CardTitle>
            <div className="h-8 w-8 rounded-lg bg-blue-100 dark:bg-blue-950 flex items-center justify-center text-blue-600">
              <Ticket className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{ticketCounts.myRequests}</div>
            <p className="text-xs text-muted-foreground">Open escalations & requests</p>
          </CardContent>
        </Card>
      </div>

      {/* DPR Report for Agent - their own data */}
      {user && (
        <DPRReportTable 
          title="My Daily Performance Review"
          description="Your personal performance metrics"
          showExport={false}
          agentIds={[user.id]}
        />
      )}
    </div>
  );
}
