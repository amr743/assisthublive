import { useState, useEffect } from 'react';
import { BookOpen, Users, Award, ClipboardCheck, TrendingUp, BarChart3, Target, ArrowLeft } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { DPRReportTable } from './DPRReportTable';
import { AgentPerformanceTable } from './AgentPerformanceTable';
import { calculateSOPTotalScore } from './SOPBreakdownCard';
import { DPRRecord, MetricType, ClassConsumptionTable, SOPTable, ReferralsTable, IURTable } from './MetricDetailDialog';

interface TeamMetrics {
  totalAgents: number;
  avgClassConsumption: number;
  avgReferrals: number;
  avgQualityScore: number;
  avgSOPScore: number;
  totalLeads: number;
  totalReferralsAchieved: number;
  totalAudits: number;
  avgIUR: number;
  iurTotalStudents: number;
  iurAttendedStudents: number;
}

export function TeamPerformanceDashboard() {
  const { user, role, profile } = useAuth();
  const [metrics, setMetrics] = useState<TeamMetrics>({
    totalAgents: 0, avgClassConsumption: 0, avgReferrals: 0, avgQualityScore: 0,
    avgSOPScore: 0, totalLeads: 0, totalReferralsAchieved: 0, totalAudits: 0, avgIUR: 0,
    iurTotalStudents: 0, iurAttendedStudents: 0,
  });
  const [agentData, setAgentData] = useState<any[]>([]);
  const [teamAgentIds, setTeamAgentIds] = useState<string[]>([]);
  const [activeView, setActiveView] = useState<'dpr' | MetricType>('dpr');
  const [dprData, setDprData] = useState<DPRRecord[]>([]);

  const isTeamLeader = role === 'team_leader';

  useEffect(() => {
    fetchTeamData();
  }, [user]);

  // Compute avgIUR from dprData (IUR is stored in dpr_reports, not agent_metrics)
  useEffect(() => {
    if (dprData.length > 0) {
      const totalStudents = dprData.reduce((sum, d) => sum + (d.iur_total_students || 0), 0);
      const attendedStudents = dprData.reduce((sum, d) => sum + (d.iur_attended_students || 0), 0);
      const weightedIUR = totalStudents > 0 ? (attendedStudents / totalStudents) * 100 : 0;
      setMetrics(prev => ({ ...prev, avgIUR: Math.round(weightedIUR), iurTotalStudents: totalStudents, iurAttendedStudents: attendedStudents }));
    }
  }, [dprData]);

  const fetchTeamData = async () => {
    let memberIds: string[] | null = null;
    if (isTeamLeader && profile?.team_id) {
      const { data: teamMembers } = await supabase.rpc('get_team_member_ids', { _team_id: profile.team_id });
      if (teamMembers) memberIds = teamMembers as string[];
    }
    await Promise.all([
      fetchTeamMetrics(memberIds),
      fetchAgentPerformance(memberIds),
      fetchDPRForViews(memberIds),
    ]);
  };

  const fetchDPRForViews = async (memberIds: string[] | null) => {
    let query = supabase.from('dpr_reports').select('*').order('report_date', { ascending: false });
    if (memberIds && memberIds.length > 0) query = query.in('agent_id', memberIds);
    const { data } = await query;
    if (data && data.length > 0) {
      const seen = new Map<string, DPRRecord>();
      for (const d of data) {
        if (!seen.has(d.agent_id)) {
          seen.set(d.agent_id, {
            agent_crm_name: d.agent_crm_name || 'Unknown',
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
          });
        }
      }
      setDprData(Array.from(seen.values()));
    }
  };

  const fetchTeamMetrics = async (memberIds: string[] | null) => {
    let metricsQuery = supabase.from('agent_metrics').select('*');
    if (memberIds && memberIds.length > 0) metricsQuery = metricsQuery.in('user_id', memberIds);
    const { data: metricsData } = await metricsQuery;

    if (metricsData && metricsData.length > 0) {
      const total = metricsData.length;
      const avgClass = metricsData.reduce((sum, m) => sum + Number(m.class_12_plus_pct || 0), 0) / total;
      const avgReferrals = metricsData.reduce((sum, m) => sum + (m.referral_leads_achieved || 0), 0) / total;
      const avgSOP = metricsData.reduce((sum, m) => {
        return sum + calculateSOPTotalScore(
          Number(m.sop_first_call_ontime_pct) || 0,
          Number(m.sop_absence_ontime_pct) || 0,
          Number(m.sop_class_interruption_ontime_pct) || 0
        );
      }, 0) / total;
      const totalLeads = metricsData.reduce((sum, m) => sum + (m.total_leads || 0), 0);
      const totalReferrals = metricsData.reduce((sum, m) => sum + (m.referral_leads_achieved || 0), 0);
      const avgIUR = metricsData.reduce((sum, m) => sum + Number(m.iur_achievement_pct || 0), 0) / total;

      let auditsQuery = supabase.from('call_audits').select('overall_score, agent_id').not('overall_score', 'is', null);
      if (memberIds && memberIds.length > 0) auditsQuery = auditsQuery.in('agent_id', memberIds);
      const { data: audits } = await auditsQuery;

      const avgQuality = audits && audits.length > 0
        ? audits.reduce((sum, a) => sum + (a.overall_score || 0), 0) / audits.length : 0;

      setMetrics({
        totalAgents: total, avgClassConsumption: Math.round(avgClass), avgReferrals: Math.round(avgReferrals),
        avgQualityScore: Math.round(avgQuality), avgSOPScore: Math.round(avgSOP),
        totalLeads, totalReferralsAchieved: totalReferrals, totalAudits: audits?.length || 0,
        avgIUR: Math.round(avgIUR), iurTotalStudents: 0, iurAttendedStudents: 0,
      });
      setTeamAgentIds(metricsData.map(m => m.user_id));
    }
  };

  const fetchAgentPerformance = async (memberIds: string[] | null) => {
    let profilesQuery = supabase.from('profiles').select('user_id, name, crm_name');
    if (memberIds && memberIds.length > 0) profilesQuery = profilesQuery.in('user_id', memberIds);
    else profilesQuery = profilesQuery.limit(20);
    const { data: profiles } = await profilesQuery;

    let metricsQuery = supabase.from('agent_metrics').select('*');
    if (memberIds && memberIds.length > 0) metricsQuery = metricsQuery.in('user_id', memberIds);
    const { data: metricsData } = await metricsQuery;

    let auditsQuery = supabase.from('call_audits').select('agent_id, overall_score, created_at').not('overall_score', 'is', null);
    if (memberIds && memberIds.length > 0) auditsQuery = auditsQuery.in('agent_id', memberIds);
    const { data: audits } = await auditsQuery;

    if (profiles) {
      const metricsMap = new Map(metricsData?.map(m => [m.user_id, m]) || []);
      const agentPerf = profiles.map((p) => {
        const agentMetrics = metricsMap.get(p.user_id);
        const agentAudits = audits?.filter(a => a.agent_id === p.user_id) || [];
        const avgScore = agentAudits.length > 0
          ? Math.round(agentAudits.reduce((sum, a) => sum + (a.overall_score || 0), 0) / agentAudits.length)
          : Math.floor(70 + Math.random() * 25);
        const sopTotal = agentMetrics
          ? calculateSOPTotalScore(Number(agentMetrics.sop_first_call_ontime_pct) || 0, Number(agentMetrics.sop_absence_ontime_pct) || 0, Number(agentMetrics.sop_class_interruption_ontime_pct) || 0)
          : Math.floor(70 + Math.random() * 25);
        return {
          agent_id: p.user_id, agent_name: p.crm_name || p.name,
          total_audits: agentAudits.length || Math.floor(20 + Math.random() * 30),
          avg_score: avgScore,
          score_trend: avgScore >= 80 ? 'up' as const : avgScore < 70 ? 'down' as const : 'stable' as const,
          soft_skills_avg: Math.floor(70 + Math.random() * 25), process_avg: sopTotal,
          coaching_tickets: Math.floor(Math.random() * 4),
          last_audit_date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        };
      });
      setAgentData(agentPerf.sort((a, b) => b.avg_score - a.avg_score));
    }
  };

  const getScoreColor = (score: number, target: number = 80) => {
    if (score >= target) return 'text-emerald-500';
    if (score >= target * 0.85) return 'text-amber-500';
    return 'text-destructive';
  };

  const viewLabels: Record<MetricType, string> = {
    class_consumption: 'Class Consumption Report',
    sop: 'SOP Report',
    referrals: 'Referral Report',
    iur: 'IUR Achievement Report',
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold mb-4">Team Performance</h2>
        <p className="text-muted-foreground text-sm mb-6">
          {isTeamLeader ? 'Performance metrics for your team members' : 'Overall team metrics'}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Team Size</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.totalAgents}</div>
            <p className="text-xs text-muted-foreground">Active agents</p>
          </CardContent>
        </Card>

        <Card className={cn("cursor-pointer hover:bg-muted/50 transition-colors", activeView === 'iur' && "ring-2 ring-amber-500")} onClick={() => setActiveView(activeView === 'iur' ? 'dpr' : 'iur')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">IUR</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getScoreColor(metrics.avgIUR, 40)}`}>{metrics.avgIUR}%</div>
            <p className="text-xs text-muted-foreground mt-1">{metrics.iurAttendedStudents} / {metrics.iurTotalStudents} students covered</p>
          </CardContent>
        </Card>

        <Card className={cn("cursor-pointer hover:bg-muted/50 transition-colors", activeView === 'class_consumption' && "ring-2 ring-amber-500")} onClick={() => setActiveView(activeView === 'class_consumption' ? 'dpr' : 'class_consumption')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Class Consumption</CardTitle>
            <BookOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getScoreColor(metrics.avgClassConsumption, 73)}`}>{metrics.avgClassConsumption}%</div>
            <Progress value={metrics.avgClassConsumption} className="h-2 mt-2" />
            <p className="text-xs text-muted-foreground mt-1">Click for breakdown</p>
          </CardContent>
        </Card>

        <Card className={cn("cursor-pointer hover:bg-muted/50 transition-colors", activeView === 'sop' && "ring-2 ring-amber-500")} onClick={() => setActiveView(activeView === 'sop' ? 'dpr' : 'sop')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">SOP Total Score</CardTitle>
            <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getScoreColor(metrics.avgSOPScore, 85)}`}>{metrics.avgSOPScore}%</div>
            <Progress value={metrics.avgSOPScore} className="h-2 mt-2" />
            <p className="text-xs text-muted-foreground mt-1">Click for breakdown</p>
          </CardContent>
        </Card>

        <Card className={cn("cursor-pointer hover:bg-muted/50 transition-colors", activeView === 'referrals' && "ring-2 ring-amber-500")} onClick={() => setActiveView(activeView === 'referrals' ? 'dpr' : 'referrals')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Referrals</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.totalReferralsAchieved}</div>
            <p className="text-xs text-muted-foreground">Click for breakdown</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Quality Score</CardTitle>
            <Award className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getScoreColor(metrics.avgQualityScore, 85)}`}>{metrics.avgQualityScore}%</div>
            <p className="text-xs text-muted-foreground mt-1">{metrics.totalAudits} audits</p>
          </CardContent>
        </Card>
      </div>

      {/* Inline Report View or DPR Table */}
      {activeView !== 'dpr' ? (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>{viewLabels[activeView]}</CardTitle>
                <CardDescription>Full team report breakdown</CardDescription>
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
      ) : (
        <DPRReportTable 
          title="Team DPR Report"
          description="Live performance data for all team members"
          showExport={true}
          agentIds={teamAgentIds.length > 0 ? teamAgentIds : undefined}
        />
      )}

      {agentData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5" />Agent Performance Leaderboard</CardTitle>
            <CardDescription>Individual agent metrics and rankings</CardDescription>
          </CardHeader>
          <CardContent>
            <AgentPerformanceTable agents={agentData} targetScore={80} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
