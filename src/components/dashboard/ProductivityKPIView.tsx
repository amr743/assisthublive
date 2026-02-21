import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Target, TrendingUp, Clock, CheckCircle2 } from 'lucide-react';
import { format, subDays } from 'date-fns';

interface ProductivityMetric {
  id: string;
  user_id: string;
  metric_date: string;
  tasks_planned: number;
  tasks_completed: number;
  tasks_on_time: number;
  tasks_overdue: number;
  tasks_rolled_over: number;
  total_estimated_minutes: number;
  total_actual_minutes: number;
  productivity_score: number;
}

interface AgentSummary {
  userId: string;
  name: string;
  tasksPlanned: number;
  tasksCompleted: number;
  tasksOnTime: number;
  tasksOverdue: number;
  tasksRolledOver: number;
  productivityScore: number;
  estimatedMinutes: number;
  actualMinutes: number;
}

export function ProductivityKPIView() {
  const { user, role } = useAuth();
  const [range, setRange] = useState<'7' | '30'>('7');
  const [metrics, setMetrics] = useState<ProductivityMetric[]>([]);
  const [agentSummaries, setAgentSummaries] = useState<AgentSummary[]>([]);
  const [trendData, setTrendData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProductivityData();
  }, [range, user?.id]);

  const fetchProductivityData = async () => {
    if (!user?.id) return;
    setLoading(true);

    try {
      const startDate = format(subDays(new Date(), parseInt(range)), 'yyyy-MM-dd');

      // Get member IDs based on role
      let memberIds: string[] = [];
      if (role === 'senior_agent' || role === 'coach') {
        const { data } = await supabase.rpc('get_small_team_members', { _user_id: user.id });
        memberIds = data || [];
      } else {
        const { data: teamId } = await supabase.rpc('get_user_team_id', { _user_id: user.id });
        if (teamId) {
          const { data } = await supabase.rpc('get_team_member_ids', { _team_id: teamId });
          memberIds = data || [];
        }
      }

      if (memberIds.length === 0) {
        setLoading(false);
        return;
      }

      // Fetch metrics
      const { data: metricsData } = await supabase
        .from('task_productivity_metrics')
        .select('*')
        .in('user_id', memberIds)
        .gte('metric_date', startDate)
        .order('metric_date', { ascending: true });

      const rawMetrics = (metricsData || []) as unknown as ProductivityMetric[];
      setMetrics(rawMetrics);

      // Fetch profiles
      const { data: profiles } = await supabase
        .from('profiles_public')
        .select('user_id, name')
        .in('user_id', memberIds);

      const nameMap = new Map((profiles || []).map(p => [p.user_id, p.name || 'Unknown']));

      // Build per-agent summaries
      const agentMap = new Map<string, AgentSummary>();
      for (const m of rawMetrics) {
        const existing = agentMap.get(m.user_id) || {
          userId: m.user_id,
          name: nameMap.get(m.user_id) || 'Unknown',
          tasksPlanned: 0,
          tasksCompleted: 0,
          tasksOnTime: 0,
          tasksOverdue: 0,
          tasksRolledOver: 0,
          productivityScore: 0,
          estimatedMinutes: 0,
          actualMinutes: 0,
        };
        existing.tasksPlanned += m.tasks_planned || 0;
        existing.tasksCompleted += m.tasks_completed || 0;
        existing.tasksOnTime += m.tasks_on_time || 0;
        existing.tasksOverdue += m.tasks_overdue || 0;
        existing.tasksRolledOver += m.tasks_rolled_over || 0;
        existing.estimatedMinutes += m.total_estimated_minutes || 0;
        existing.actualMinutes += m.total_actual_minutes || 0;
        agentMap.set(m.user_id, existing);
      }

      // Calculate average productivity score per agent
      for (const [uid, summary] of agentMap) {
        const agentMetrics = rawMetrics.filter(m => m.user_id === uid);
        if (agentMetrics.length > 0) {
          summary.productivityScore = Math.round(
            agentMetrics.reduce((sum, m) => sum + (m.productivity_score || 0), 0) / agentMetrics.length
          );
        }
      }

      setAgentSummaries(Array.from(agentMap.values()).sort((a, b) => b.productivityScore - a.productivityScore));

      // Build trend data (aggregate by date)
      const dateMap = new Map<string, { date: string; score: number; count: number; completed: number; planned: number }>();
      for (const m of rawMetrics) {
        const existing = dateMap.get(m.metric_date) || { date: m.metric_date, score: 0, count: 0, completed: 0, planned: 0 };
        existing.score += m.productivity_score || 0;
        existing.count += 1;
        existing.completed += m.tasks_completed || 0;
        existing.planned += m.tasks_planned || 0;
        dateMap.set(m.metric_date, existing);
      }

      setTrendData(
        Array.from(dateMap.values())
          .map(d => ({
            date: format(new Date(d.date), 'MMM dd'),
            avgScore: Math.round(d.score / d.count),
            completed: d.completed,
            planned: d.planned,
          }))
          .sort((a, b) => a.date.localeCompare(b.date))
      );
    } catch (error) {
      console.error('Error fetching productivity data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Compute totals
  const totalPlanned = agentSummaries.reduce((s, a) => s + a.tasksPlanned, 0);
  const totalCompleted = agentSummaries.reduce((s, a) => s + a.tasksCompleted, 0);
  const totalOnTime = agentSummaries.reduce((s, a) => s + a.tasksOnTime, 0);
  const avgScore = agentSummaries.length > 0
    ? Math.round(agentSummaries.reduce((s, a) => s + a.productivityScore, 0) / agentSummaries.length)
    : 0;
  const onTimeRate = totalCompleted > 0 ? Math.round((totalOnTime / totalCompleted) * 100) : 0;
  const topPerformers = agentSummaries.filter(a => a.productivityScore >= 80).slice(0, 5);
  const needsSupport = agentSummaries.filter(a => a.tasksOverdue > 0 || a.productivityScore < 60).slice(0, 5);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Range toggle */}
      <div className="flex gap-2">
        <Button
          variant={range === '7' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setRange('7')}
        >
          Last 7 Days
        </Button>
        <Button
          variant={range === '30' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setRange('30')}
        >
          Last 30 Days
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Tasks Planned</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalPlanned}</div>
            <p className="text-xs text-muted-foreground">across all agents</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tasks Completed</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalCompleted}</div>
            <p className="text-xs text-muted-foreground">{totalPlanned > 0 ? Math.round((totalCompleted / totalPlanned) * 100) : 0}% completion</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">On-Time Rate</CardTitle>
            <Clock className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{onTimeRate}%</div>
            <p className="text-xs text-muted-foreground">{totalOnTime} of {totalCompleted} on time</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Productivity</CardTitle>
            <TrendingUp className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{avgScore}%</div>
            <p className="text-xs text-muted-foreground">team average</p>
          </CardContent>
        </Card>
      </div>

      {/* Trend chart */}
      {trendData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Productivity Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="avgScore" name="Avg Score %" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="completed" name="Completed" stroke="hsl(142, 71%, 45%)" strokeWidth={1.5} dot={false} />
                <Line type="monotone" dataKey="planned" name="Planned" stroke="hsl(217, 91%, 60%)" strokeWidth={1.5} dot={false} strokeDasharray="4 4" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Per-agent breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Agent Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          {agentSummaries.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground">No productivity data available for this period</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Agent</TableHead>
                  <TableHead className="text-right">Planned</TableHead>
                  <TableHead className="text-right">Completed</TableHead>
                  <TableHead className="text-right">On-Time</TableHead>
                  <TableHead className="text-right">Overdue</TableHead>
                  <TableHead className="text-right">Rolled</TableHead>
                  <TableHead className="text-right">Score</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {agentSummaries.map((agent) => (
                  <TableRow key={agent.userId}>
                    <TableCell className="font-medium">{agent.name}</TableCell>
                    <TableCell className="text-right">{agent.tasksPlanned}</TableCell>
                    <TableCell className="text-right">{agent.tasksCompleted}</TableCell>
                    <TableCell className="text-right">{agent.tasksOnTime}</TableCell>
                    <TableCell className="text-right">
                      {agent.tasksOverdue > 0 ? (
                        <Badge variant="destructive" className="text-xs">{agent.tasksOverdue}</Badge>
                      ) : '0'}
                    </TableCell>
                    <TableCell className="text-right">{agent.tasksRolledOver}</TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant={agent.productivityScore >= 80 ? 'default' : agent.productivityScore >= 60 ? 'secondary' : 'destructive'}
                        className="text-xs"
                      >
                        {agent.productivityScore}%
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Duration comparison */}
      {agentSummaries.some(a => a.estimatedMinutes > 0 || a.actualMinutes > 0) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Estimated vs Actual Duration (minutes)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={agentSummaries.map(a => ({ name: a.name, estimated: a.estimatedMinutes, actual: a.actualMinutes }))}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="estimated" name="Estimated" fill="hsl(217, 91%, 60%)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="actual" name="Actual" fill="hsl(142, 71%, 45%)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Productivity Drill-Down: Top Performers</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {topPerformers.length === 0 ? (
              <p className="text-sm text-muted-foreground">No top performers in this period yet.</p>
            ) : (
              topPerformers.map((agent) => (
                <div key={agent.userId} className="flex items-center justify-between rounded border p-2">
                  <span className="text-sm font-medium">{agent.name}</span>
                  <Badge>{agent.productivityScore}%</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Productivity Drill-Down: Needs Attention</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {needsSupport.length === 0 ? (
              <p className="text-sm text-muted-foreground">No flagged agents in this period.</p>
            ) : (
              needsSupport.map((agent) => (
                <div key={agent.userId} className="flex items-center justify-between rounded border p-2">
                  <span className="text-sm font-medium">{agent.name}</span>
                  <div className="flex items-center gap-2 text-xs">
                    <Badge variant="destructive">{agent.tasksOverdue} overdue</Badge>
                    <Badge variant="secondary">{agent.productivityScore}% score</Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

    </div>
  );
}
