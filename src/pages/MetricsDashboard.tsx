import { useState, useEffect } from 'react';
import { BarChart3, TrendingUp, TrendingDown, Target, Users, FileCheck, Award } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { QualityTrendsChart } from '@/components/dashboard/QualityTrendsChart';
import { AgentPerformanceTable } from '@/components/dashboard/AgentPerformanceTable';
import { RuleViolationsChart } from '@/components/dashboard/RuleViolationsChart';
import { supabase } from '@/integrations/supabase/client';

// Mock data for demonstration - will be replaced with real data from call_audits
const mockTrendData = [
  { date: 'Jan 20', weighted_total: 72, soft_skills: 75, process_compliance: 68, forms_audit: 80, customer_engagement: 65, call_count: 12 },
  { date: 'Jan 21', weighted_total: 75, soft_skills: 78, process_compliance: 70, forms_audit: 85, customer_engagement: 68, call_count: 15 },
  { date: 'Jan 22', weighted_total: 78, soft_skills: 80, process_compliance: 75, forms_audit: 82, customer_engagement: 72, call_count: 18 },
  { date: 'Jan 23', weighted_total: 74, soft_skills: 76, process_compliance: 72, forms_audit: 78, customer_engagement: 70, call_count: 14 },
  { date: 'Jan 24', weighted_total: 82, soft_skills: 85, process_compliance: 78, forms_audit: 88, customer_engagement: 75, call_count: 20 },
  { date: 'Jan 25', weighted_total: 85, soft_skills: 88, process_compliance: 82, forms_audit: 90, customer_engagement: 78, call_count: 22 },
  { date: 'Jan 26', weighted_total: 83, soft_skills: 86, process_compliance: 80, forms_audit: 85, customer_engagement: 80, call_count: 19 },
  { date: 'Jan 27', weighted_total: 87, soft_skills: 90, process_compliance: 84, forms_audit: 88, customer_engagement: 82, call_count: 25 },
  { date: 'Jan 28', weighted_total: 86, soft_skills: 88, process_compliance: 85, forms_audit: 90, customer_engagement: 80, call_count: 21 },
  { date: 'Jan 29', weighted_total: 89, soft_skills: 92, process_compliance: 86, forms_audit: 92, customer_engagement: 85, call_count: 24 },
];

const mockAgentData = [
  { agent_id: '1', agent_name: 'Maria Santos', total_audits: 45, avg_score: 92, score_trend: 'up' as const, soft_skills_avg: 95, process_avg: 88, coaching_tickets: 0, last_audit_date: 'Jan 29' },
  { agent_id: '2', agent_name: 'John Chen', total_audits: 38, avg_score: 85, score_trend: 'up' as const, soft_skills_avg: 88, process_avg: 82, coaching_tickets: 1, last_audit_date: 'Jan 28' },
  { agent_id: '3', agent_name: 'Ana Rodriguez', total_audits: 42, avg_score: 78, score_trend: 'stable' as const, soft_skills_avg: 80, process_avg: 75, coaching_tickets: 2, last_audit_date: 'Jan 29' },
  { agent_id: '4', agent_name: 'Mike Johnson', total_audits: 35, avg_score: 72, score_trend: 'down' as const, soft_skills_avg: 74, process_avg: 68, coaching_tickets: 3, last_audit_date: 'Jan 27' },
  { agent_id: '5', agent_name: 'Lisa Park', total_audits: 28, avg_score: 55, score_trend: 'down' as const, soft_skills_avg: 52, process_avg: 58, coaching_tickets: 5, last_audit_date: 'Jan 26' },
];

const mockViolations = [
  { rule_code: 'SS-CARE', rule_name: 'CARE Sequence', violation_count: 24, rule_type: 'soft_skill' as const },
  { rule_code: 'SS-DISC', rule_name: 'Discovery Rule of 3', violation_count: 18, rule_type: 'soft_skill' as const },
  { rule_code: 'WA_FU_30MIN', rule_name: 'WA Follow-up SLA', violation_count: 15, rule_type: 'sla' as const },
  { rule_code: 'SS-OWN', rule_name: 'Ownership Signals', violation_count: 12, rule_type: 'soft_skill' as const },
  { rule_code: 'CCS-3', rule_name: 'No Improvement Handle', violation_count: 10, rule_type: 'common_concern' as const },
  { rule_code: 'REMARK_15MIN', rule_name: 'Remark SLA', violation_count: 8, rule_type: 'sla' as const },
  { rule_code: 'SS-RTS', rule_name: 'Referral Transition', violation_count: 7, rule_type: 'soft_skill' as const },
  { rule_code: 'CCS-9', rule_name: 'Tech Troubleshoot', violation_count: 5, rule_type: 'common_concern' as const },
];

export default function MetricsDashboard() {
  const [dateRange, setDateRange] = useState('7d');
  const [selectedTeam, setSelectedTeam] = useState('all');
  const [stats, setStats] = useState({
    totalAudits: 0,
    avgScore: 0,
    avgHandleTime: '0:00',
    fcr: 0,
  });

  useEffect(() => {
    // Fetch real statistics from database
    const fetchStats = async () => {
      const { data: audits, error } = await supabase
        .from('call_audits')
        .select('overall_score, created_at')
        .order('created_at', { ascending: false })
        .limit(100);

      if (!error && audits) {
        const totalAudits = audits.length;
        const avgScore = totalAudits > 0 
          ? Math.round(audits.reduce((sum, a) => sum + (a.overall_score || 0), 0) / totalAudits)
          : 0;
        
        setStats({
          totalAudits,
          avgScore,
          avgHandleTime: '4:32',
          fcr: 78,
        });
      }
    };

    fetchStats();
  }, [dateRange]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Metrics Dashboard</h1>
          <p className="text-muted-foreground">Quality performance analytics using v2.2 weighted scorecard</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={dateRange} onValueChange={setDateRange}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="14d">Last 14 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
          <Select value={selectedTeam} onValueChange={setSelectedTeam}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="All Teams" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Teams</SelectItem>
              <SelectItem value="team-a">Team Alpha</SelectItem>
              <SelectItem value="team-b">Team Beta</SelectItem>
              <SelectItem value="team-c">Team Gamma</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Audits</CardTitle>
            <FileCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalAudits || mockTrendData.reduce((s, d) => s + d.call_count, 0)}</div>
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <TrendingUp className="h-3 w-3 text-emerald-500" />
              +12% from last period
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Weighted Score</CardTitle>
            <Award className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.avgScore || mockTrendData[mockTrendData.length - 1].weighted_total}%</div>
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <TrendingUp className="h-3 w-3 text-emerald-500" />
              Target: 80%
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Handle Time</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.avgHandleTime}</div>
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <TrendingDown className="h-3 w-3 text-emerald-500" />
              -8% improvement
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">FCR Rate</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.fcr}%</div>
            <p className="text-xs text-muted-foreground">First Call Resolution</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="trends" className="space-y-4">
        <TabsList>
          <TabsTrigger value="trends">Quality Trends</TabsTrigger>
          <TabsTrigger value="agents">Agent Performance</TabsTrigger>
          <TabsTrigger value="violations">Rule Violations</TabsTrigger>
        </TabsList>

        <TabsContent value="trends" className="space-y-4">
          <QualityTrendsChart data={mockTrendData} targetScore={80} />
          
          {/* Category Performance Summary */}
          <div className="grid md:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Soft Skills</CardTitle>
                <CardDescription>50% weight</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-primary">
                  {mockTrendData[mockTrendData.length - 1].soft_skills}%
                </div>
                <p className="text-xs text-emerald-600">+3% vs target</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Process Compliance</CardTitle>
                <CardDescription>30% weight</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-primary">
                  {mockTrendData[mockTrendData.length - 1].process_compliance}%
                </div>
                <p className="text-xs text-emerald-600">+6% vs target</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Forms Audit</CardTitle>
                <CardDescription>10% weight</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-primary">
                  {mockTrendData[mockTrendData.length - 1].forms_audit}%
                </div>
                <p className="text-xs text-emerald-600">+12% vs target</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Customer Engagement</CardTitle>
                <CardDescription>10% weight</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-primary">
                  {mockTrendData[mockTrendData.length - 1].customer_engagement}%
                </div>
                <p className="text-xs text-emerald-600">+5% vs target</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="agents" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Agent Performance Leaderboard
              </CardTitle>
              <CardDescription>
                Individual agent metrics based on weighted scorecard v2.2
              </CardDescription>
            </CardHeader>
            <CardContent>
              <AgentPerformanceTable agents={mockAgentData} targetScore={80} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="violations" className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <RuleViolationsChart violations={mockViolations} />
            
            <Card>
              <CardHeader>
                <CardTitle>Coaching Focus Areas</CardTitle>
                <CardDescription>Recommended team-wide coaching based on violations</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-destructive" />
                    <span className="font-medium text-destructive">High Priority</span>
                  </div>
                  <p className="mt-1 text-sm">CARE Sequence Discipline - 24 violations</p>
                  <p className="text-xs text-muted-foreground">Agents offering solutions before completing CARE sequence</p>
                </div>
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-amber-500" />
                    <span className="font-medium text-amber-600">Medium Priority</span>
                  </div>
                  <p className="mt-1 text-sm">Discovery Rule of 3 - 18 violations</p>
                  <p className="text-xs text-muted-foreground">Insufficient discovery questions before solutioning</p>
                </div>
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-amber-500" />
                    <span className="font-medium text-amber-600">Medium Priority</span>
                  </div>
                  <p className="mt-1 text-sm">WhatsApp Follow-up SLA - 15 breaches</p>
                  <p className="text-xs text-muted-foreground">Follow-ups not sent within 30-minute window</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
