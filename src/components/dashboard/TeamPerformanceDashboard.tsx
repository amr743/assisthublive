import { useState, useEffect } from 'react';
import { BookOpen, Users, Award, ClipboardCheck, TrendingUp, BarChart3, Target } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { QualityTrendsChart } from './QualityTrendsChart';
import { AgentPerformanceTable } from './AgentPerformanceTable';

interface TeamMetrics {
  totalAgents: number;
  avgClassConsumption: number;
  avgReferrals: number;
  avgQualityScore: number;
  avgSOPScore: number;
  totalLeads: number;
  totalReferralsAchieved: number;
  totalAudits: number;
}

export function TeamPerformanceDashboard() {
  const { user, role } = useAuth();
  const [metrics, setMetrics] = useState<TeamMetrics>({
    totalAgents: 0,
    avgClassConsumption: 0,
    avgReferrals: 0,
    avgQualityScore: 0,
    avgSOPScore: 0,
    totalLeads: 0,
    totalReferralsAchieved: 0,
    totalAudits: 0,
  });
  const [trendData, setTrendData] = useState<any[]>([]);
  const [agentData, setAgentData] = useState<any[]>([]);

  useEffect(() => {
    fetchTeamMetrics();
    generateTrendData();
    fetchAgentPerformance();
  }, [user]);

  const fetchTeamMetrics = async () => {
    // Fetch aggregated metrics from agent_metrics table
    const { data: metricsData } = await supabase
      .from('agent_metrics')
      .select('*');

    if (metricsData && metricsData.length > 0) {
      const total = metricsData.length;
      const avgClass = metricsData.reduce((sum, m) => sum + Number(m.class_12_plus_pct || 0), 0) / total;
      const avgReferrals = metricsData.reduce((sum, m) => sum + (m.referral_leads_achieved || 0), 0) / total;
      const avgSOP = metricsData.reduce((sum, m) => sum + Number(m.sop_avg_ontime_pct || 0), 0) / total;
      const totalLeads = metricsData.reduce((sum, m) => sum + (m.total_leads || 0), 0);
      const totalReferrals = metricsData.reduce((sum, m) => sum + (m.referral_leads_achieved || 0), 0);

      // Fetch quality scores from audits
      const { data: audits } = await supabase
        .from('call_audits')
        .select('overall_score')
        .not('overall_score', 'is', null);

      const avgQuality = audits && audits.length > 0
        ? audits.reduce((sum, a) => sum + (a.overall_score || 0), 0) / audits.length
        : 0;

      setMetrics({
        totalAgents: total,
        avgClassConsumption: Math.round(avgClass),
        avgReferrals: Math.round(avgReferrals),
        avgQualityScore: Math.round(avgQuality),
        avgSOPScore: Math.round(avgSOP),
        totalLeads,
        totalReferralsAchieved: totalReferrals,
        totalAudits: audits?.length || 0,
      });
    } else {
      // Fallback with mock data for demo
      setMetrics({
        totalAgents: 45,
        avgClassConsumption: 65,
        avgReferrals: 12,
        avgQualityScore: 82,
        avgSOPScore: 87,
        totalLeads: 4500,
        totalReferralsAchieved: 540,
        totalAudits: 320,
      });
    }
  };

  const generateTrendData = () => {
    // Generate sample trend data for the chart
    const data = [];
    const now = new Date();
    for (let i = 9; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      data.push({
        date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        weighted_total: 75 + Math.random() * 15,
        soft_skills: 78 + Math.random() * 12,
        process_compliance: 72 + Math.random() * 18,
        forms_audit: 80 + Math.random() * 15,
        customer_engagement: 70 + Math.random() * 20,
        call_count: Math.floor(15 + Math.random() * 15),
      });
    }
    setTrendData(data);
  };

  const fetchAgentPerformance = async () => {
    // Fetch profiles for agent names
    const { data: profiles } = await supabase
      .from('profiles')
      .select('user_id, name')
      .limit(20);

    // Fetch audits for scoring
    const { data: audits } = await supabase
      .from('call_audits')
      .select('agent_id, overall_score, created_at')
      .not('overall_score', 'is', null);

    if (profiles) {
      const agentPerf = profiles.map((profile, idx) => {
        const agentAudits = audits?.filter(a => a.agent_id === profile.user_id) || [];
        const avgScore = agentAudits.length > 0
          ? Math.round(agentAudits.reduce((sum, a) => sum + (a.overall_score || 0), 0) / agentAudits.length)
          : Math.floor(70 + Math.random() * 25);

        return {
          agent_id: profile.user_id,
          agent_name: profile.name,
          total_audits: agentAudits.length || Math.floor(20 + Math.random() * 30),
          avg_score: avgScore,
          score_trend: avgScore >= 80 ? 'up' as const : avgScore < 70 ? 'down' as const : 'stable' as const,
          soft_skills_avg: Math.floor(70 + Math.random() * 25),
          process_avg: Math.floor(65 + Math.random() * 30),
          coaching_tickets: Math.floor(Math.random() * 4),
          last_audit_date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        };
      });

      setAgentData(agentPerf.sort((a, b) => b.avg_score - a.avg_score));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold mb-4">Team Performance</h2>
        <p className="text-muted-foreground text-sm mb-6">
          Overall team metrics for class consumption, referrals, quality, and SOPs
        </p>
      </div>

      {/* Team KPIs */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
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

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Class Consumption</CardTitle>
            <BookOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.avgClassConsumption}%</div>
            <Progress value={metrics.avgClassConsumption} className="h-2 mt-2" />
            <p className="text-xs text-muted-foreground mt-1">{metrics.totalLeads} total leads</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Referrals</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.totalReferralsAchieved}</div>
            <p className="text-xs text-muted-foreground">
              <TrendingUp className="h-3 w-3 inline text-emerald-500" /> Avg {metrics.avgReferrals} per agent
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Quality Score</CardTitle>
            <Award className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${metrics.avgQualityScore >= 80 ? 'text-emerald-500' : metrics.avgQualityScore < 70 ? 'text-destructive' : ''}`}>
              {metrics.avgQualityScore}%
            </div>
            <Progress value={metrics.avgQualityScore} className="h-2 mt-2" />
            <p className="text-xs text-muted-foreground mt-1">{metrics.totalAudits} audits completed</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">SOP Score</CardTitle>
            <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${metrics.avgSOPScore >= 85 ? 'text-emerald-500' : metrics.avgSOPScore < 75 ? 'text-destructive' : ''}`}>
              {metrics.avgSOPScore}%
            </div>
            <Progress value={metrics.avgSOPScore} className="h-2 mt-2" />
            <p className="text-xs text-muted-foreground mt-1">On-time compliance</p>
          </CardContent>
        </Card>
      </div>

      {/* Quality Trends */}
      {trendData.length > 0 && (
        <QualityTrendsChart data={trendData} targetScore={80} />
      )}

      {/* Agent Leaderboard */}
      {agentData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Agent Performance Leaderboard
            </CardTitle>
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
