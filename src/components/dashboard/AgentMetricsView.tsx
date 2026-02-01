import { useState, useEffect } from 'react';
import { BookOpen, Users, Award, ClipboardCheck, TrendingUp, TrendingDown, Target } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface MetricCardProps {
  title: string;
  value: string | number;
  target?: string | number;
  icon: React.ReactNode;
  trend?: 'up' | 'down' | 'neutral';
  progress?: number;
  subtitle?: string;
}

function MetricCard({ title, value, target, icon, trend, progress, subtitle }: MetricCardProps) {
  return (
    <Card>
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
  } | null>(null);
  const [tickets, setTickets] = useState<any[]>([]);

  useEffect(() => {
    if (user) {
      fetchMetrics();
      fetchTickets();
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
          { name: 'First Call', total: metricsData.sop_first_call_total || 0, onTimePct: Number(metricsData.sop_first_call_ontime_pct) || 0 },
          { name: 'Absence Warning', total: metricsData.sop_absence_total || 0, onTimePct: Number(metricsData.sop_absence_ontime_pct) || 0 },
          { name: 'Class Interruption', total: metricsData.sop_class_interruption_total || 0, onTimePct: Number(metricsData.sop_class_interruption_ontime_pct) || 0 },
        ],
        totalSOP: metricsData.sop_total || 0,
        avgSOPOntime: Number(metricsData.sop_avg_ontime_pct) || 0,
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
      });
    }
  };

  const fetchTickets = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('tickets')
      .select('*')
      .eq('submitted_by', user.id)
      .order('created_at', { ascending: false })
      .limit(10);
    setTickets(data || []);
  };

  if (!metrics) return <div className="text-muted-foreground">Loading metrics...</div>;

  const referralProgress = metrics.referrals.leadsTarget > 0 
    ? (metrics.referrals.leadsAchieved / metrics.referrals.leadsTarget) * 100 
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold mb-4">My Performance</h2>
        
        {/* Main KPIs */}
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
          <MetricCard
            title="Quality Score"
            value={`${metrics.qualityScore}%`}
            icon={<Award className="h-4 w-4" />}
            trend={metrics.qualityScore >= 80 ? 'up' : metrics.qualityScore < 70 ? 'down' : 'neutral'}
            subtitle={`Based on ${metrics.totalAudits} audited calls`}
          />
          <MetricCard
            title="Total SOP Score"
            value={`${metrics.avgSOPOntime}%`}
            icon={<ClipboardCheck className="h-4 w-4" />}
            subtitle={`${metrics.totalSOP} total SOPs processed`}
            progress={metrics.avgSOPOntime}
          />
        </div>
      </div>

      {/* SOP Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5" />
            SOP Performance Breakdown
          </CardTitle>
          <CardDescription>First Call, Absence Warning, and Class Interruption SOPs</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            {metrics.sops.map((sop) => (
              <div key={sop.name} className="p-4 rounded-lg border bg-card">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-sm font-medium">{sop.name}</span>
                  <span className={`text-lg font-bold ${sop.onTimePct >= 90 ? 'text-emerald-500' : sop.onTimePct < 80 ? 'text-destructive' : 'text-amber-500'}`}>
                    {sop.onTimePct}%
                  </span>
                </div>
                <Progress value={sop.onTimePct} className="h-2" />
                <p className="text-xs text-muted-foreground mt-1">{sop.total} total • On-time rate</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recent Tickets */}
      <Card>
        <CardHeader>
          <CardTitle>My Submitted Tickets</CardTitle>
          <CardDescription>Escalations, requests, and customer tickets</CardDescription>
        </CardHeader>
        <CardContent>
          {tickets.length === 0 ? (
            <p className="text-muted-foreground text-sm">No tickets submitted yet.</p>
          ) : (
            <div className="space-y-2">
              {tickets.map((ticket) => (
                <div key={ticket.id} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="font-medium text-sm">{ticket.subject}</p>
                    <p className="text-xs text-muted-foreground">{ticket.ticket_type} • {new Date(ticket.created_at).toLocaleDateString()}</p>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    ticket.status === 'open' ? 'bg-blue-100 text-blue-700' :
                    ticket.status === 'in_progress' ? 'bg-amber-100 text-amber-700' :
                    ticket.status === 'resolved' ? 'bg-emerald-100 text-emerald-700' :
                    'bg-muted text-muted-foreground'
                  }`}>
                    {ticket.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
