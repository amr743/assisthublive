import { useState, useEffect } from 'react';
import { CheckCircle, Circle, Coffee, UtensilsCrossed, Users, Headphones, MonitorOff, Clock, Activity, ListChecks, Target, Download } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { AUXScheduleView } from './AUXScheduleView';

type UserStatusType = 'unavailable' | 'available' | 'coaching' | 'break_15' | 'lunch_60' | 'management_activity';

const statusConfig: Record<UserStatusType, { label: string; icon: React.ReactNode; color: string; bgColor: string }> = {
  unavailable: { label: 'Unavailable', icon: <MonitorOff className="h-4 w-4" />, color: 'text-muted-foreground', bgColor: 'bg-muted' },
  available: { label: 'Available', icon: <Circle className="h-4 w-4" />, color: 'text-emerald-500', bgColor: 'bg-emerald-100 dark:bg-emerald-950' },
  coaching: { label: 'Coaching', icon: <Users className="h-4 w-4" />, color: 'text-blue-500', bgColor: 'bg-blue-100 dark:bg-blue-950' },
  break_15: { label: 'Break', icon: <Coffee className="h-4 w-4" />, color: 'text-amber-500', bgColor: 'bg-amber-100 dark:bg-amber-950' },
  lunch_60: { label: 'Lunch', icon: <UtensilsCrossed className="h-4 w-4" />, color: 'text-orange-500', bgColor: 'bg-orange-100 dark:bg-orange-950' },
  management_activity: { label: 'Management', icon: <Headphones className="h-4 w-4" />, color: 'text-purple-500', bgColor: 'bg-purple-100 dark:bg-purple-950' },
};

interface TeamMemberStatus {
  user_id: string;
  name: string;
  status: UserStatusType;
  status_started_at: string;
  team_name?: string;
}

interface AgentConformance {
  userId: string;
  name: string;
  totalTasks: number;
  startedOnTime: number;
  completedOnTime: number;
  conformancePct: number;
  onTimeCompletionPct: number;
}

interface StatusSummary {
  available: number;
  unavailable: number;
  coaching: number;
  break: number;
  lunch: number;
  total: number;
}

export function ConformanceDashboard() {
  const { user, role } = useAuth();
  const [teamStatus, setTeamStatus] = useState<TeamMemberStatus[]>([]);
  const [statusSummary, setStatusSummary] = useState<StatusSummary>({ available: 0, unavailable: 0, coaching: 0, break: 0, lunch: 0, total: 0 });
  const [agentConformance, setAgentConformance] = useState<AgentConformance[]>([]);
  const [overallConformance, setOverallConformance] = useState(0);

  const isTeamLeaderPlus = ['team_leader', 'operation_manager', 'business_line_manager', 'admin', 'quality'].includes(role);

  useEffect(() => {
    fetchTeamStatus();
    fetchPerAgentConformance();

    const channel = supabase
      .channel('conformance_status_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_status' }, () => fetchTeamStatus())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_plan_tasks' }, () => fetchPerAgentConformance())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const fetchTeamStatus = async () => {
    const { data: statusData } = await supabase.from('user_status').select('user_id, status, status_started_at');
    if (!statusData) return;

    const userIds = statusData.map(s => s.user_id);
    const { data: profiles } = await supabase.from('profiles').select('user_id, name, team_id').in('user_id', userIds);
    const { data: teams } = await supabase.from('teams').select('id, name');

    const teamMap = new Map(teams?.map(t => [t.id, t.name]) || []);
    const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);

    const enrichedStatus: TeamMemberStatus[] = statusData.map(s => {
      const profile = profileMap.get(s.user_id);
      return {
        user_id: s.user_id,
        name: profile?.name || 'Unknown',
        status: s.status as UserStatusType,
        status_started_at: s.status_started_at,
        team_name: profile?.team_id ? teamMap.get(profile.team_id) : undefined,
      };
    });

    setTeamStatus(enrichedStatus);
    setStatusSummary({
      available: enrichedStatus.filter(s => s.status === 'available').length,
      unavailable: enrichedStatus.filter(s => s.status === 'unavailable').length,
      coaching: enrichedStatus.filter(s => s.status === 'coaching').length,
      break: enrichedStatus.filter(s => s.status === 'break_15').length,
      lunch: enrichedStatus.filter(s => s.status === 'lunch_60').length,
      total: enrichedStatus.length,
    });
  };

  const fetchPerAgentConformance = async () => {
    const today = new Date().toISOString().split('T')[0];
    const { data: tasks } = await supabase
      .from('game_plan_tasks')
      .select('id, user_id, status, scheduled_time, actual_start_time, actual_end_time, estimated_duration_minutes, completed_at, is_overdue')
      .gte('created_at', `${today}T00:00:00`)
      .lte('created_at', `${today}T23:59:59`);

    if (!tasks || tasks.length === 0) {
      setAgentConformance([]);
      setOverallConformance(0);
      return;
    }

    const userIds = [...new Set(tasks.map(t => t.user_id))];
    const { data: profiles } = await supabase.from('profiles').select('user_id, name, crm_name').in('user_id', userIds);
    const nameMap = new Map((profiles || []).map(p => [p.user_id, p.crm_name || p.name || 'Unknown']));

    const agentMap = new Map<string, AgentConformance>();
    for (const t of tasks) {
      const existing = agentMap.get(t.user_id) || {
        userId: t.user_id,
        name: nameMap.get(t.user_id) || 'Unknown',
        totalTasks: 0, startedOnTime: 0, completedOnTime: 0, conformancePct: 0, onTimeCompletionPct: 0,
      };
      existing.totalTasks++;

      // Started on time: actual_start_time <= scheduled_time
      if (t.actual_start_time && t.scheduled_time) {
        const actualStart = new Date(t.actual_start_time);
        const scheduled = new Date(t.scheduled_time);
        if (actualStart <= scheduled) existing.startedOnTime++;
      }

      // Completed on time: completed and not overdue
      if (t.status === 'completed' && !t.is_overdue) existing.completedOnTime++;

      agentMap.set(t.user_id, existing);
    }

    const results = Array.from(agentMap.values()).map(a => ({
      ...a,
      conformancePct: a.totalTasks > 0 ? Math.round((a.startedOnTime / a.totalTasks) * 100) : 0,
      onTimeCompletionPct: a.totalTasks > 0 ? Math.round((a.completedOnTime / a.totalTasks) * 100) : 0,
    }));

    setAgentConformance(results.sort((a, b) => b.conformancePct - a.conformancePct));

    const totalTasks = results.reduce((s, a) => s + a.totalTasks, 0);
    const totalOnTime = results.reduce((s, a) => s + a.startedOnTime, 0);
    setOverallConformance(totalTasks > 0 ? Math.round((totalOnTime / totalTasks) * 100) : 0);
  };

  const handleExportConformance = () => {
    const headers = ['Agent', 'Total Tasks', 'Started On Time', 'Completed On Time', 'Conformance %', 'On-Time Rate %'];
    const rows = agentConformance.map(a => [a.name, a.totalTasks, a.startedOnTime, a.completedOnTime, a.conformancePct, a.onTimeCompletionPct]);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `conformance_report_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatDuration = (startTime: string) => {
    const start = new Date(startTime);
    const now = new Date();
    const diffMins = Math.floor((now.getTime() - start.getTime()) / 60000);
    if (diffMins < 60) return `${diffMins}m`;
    return `${Math.floor(diffMins / 60)}h ${diffMins % 60}m`;
  };

  const occupancyRate = statusSummary.total > 0 ? Math.round((statusSummary.available / statusSummary.total) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Conformance Dashboard</h2>
          <p className="text-muted-foreground text-sm">Per-agent task conformance and real-time team status</p>
        </div>
        {isTeamLeaderPlus && agentConformance.length > 0 && (
          <Button variant="outline" size="sm" onClick={handleExportConformance}>
            <Download className="mr-2 h-4 w-4" /> Export Conformance
          </Button>
        )}
      </div>

      {/* Overall Conformance */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <ListChecks className="h-4 w-4" /> Overall Conformance Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={cn("text-4xl font-bold", overallConformance >= 80 ? 'text-emerald-500' : overallConformance >= 60 ? 'text-amber-500' : 'text-destructive')}>
              {overallConformance}%
            </div>
            <Progress value={overallConformance} className="h-3 mt-4" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Activity className="h-4 w-4" /> Agent Availability
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-primary">{occupancyRate}%</div>
            <Progress value={occupancyRate} className="h-2 mt-2" />
            <p className="text-xs text-muted-foreground mt-2">{statusSummary.available} of {statusSummary.total} available</p>
          </CardContent>
        </Card>
      </div>

      {/* Per-Agent Conformance Table */}
      {agentConformance.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Per-Agent Conformance Breakdown</CardTitle>
            <CardDescription>Tasks started on time and completed on time per agent</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Agent</TableHead>
                  <TableHead className="text-right">Total Tasks</TableHead>
                  <TableHead className="text-right">Started On Time</TableHead>
                  <TableHead className="text-right">Completed On Time</TableHead>
                  <TableHead className="text-right">Conformance</TableHead>
                  <TableHead className="text-right">On-Time Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {agentConformance.map(a => (
                  <TableRow key={a.userId}>
                    <TableCell className="font-medium">{a.name}</TableCell>
                    <TableCell className="text-right">{a.totalTasks}</TableCell>
                    <TableCell className="text-right">{a.startedOnTime}</TableCell>
                    <TableCell className="text-right">{a.completedOnTime}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={a.conformancePct >= 80 ? 'default' : a.conformancePct >= 60 ? 'secondary' : 'destructive'}>{a.conformancePct}%</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={a.onTimeCompletionPct >= 80 ? 'default' : 'secondary'}>{a.onTimeCompletionPct}%</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Status Summary Cards */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card className="border-l-4 border-l-emerald-500"><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-emerald-600">Available</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{statusSummary.available}</div></CardContent></Card>
        <Card className="border-l-4 border-l-blue-500"><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-blue-600">Coaching</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{statusSummary.coaching}</div></CardContent></Card>
        <Card className="border-l-4 border-l-amber-500"><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-amber-600">On Break</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{statusSummary.break}</div></CardContent></Card>
        <Card className="border-l-4 border-l-orange-500"><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-orange-600">Lunch</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{statusSummary.lunch}</div></CardContent></Card>
        <Card className="border-l-4 border-l-muted-foreground"><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Unavailable</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{statusSummary.unavailable}</div></CardContent></Card>
      </div>

      {/* AUX Schedule Monitor */}
      <AUXScheduleView />

      {/* Real-time Team Status Grid */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" /> Real-Time Team Status</CardTitle>
          <CardDescription>Live view of team member status with duration</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {teamStatus.map((member) => {
              const config = statusConfig[member.status];
              return (
                <div key={member.user_id} className={cn("p-3 rounded-lg border flex items-center justify-between", config.bgColor)}>
                  <div className="flex items-center gap-3">
                    <div className={cn("p-2 rounded-full bg-background", config.color)}>{config.icon}</div>
                    <div>
                      <p className="font-medium text-sm">{member.name}</p>
                      {member.team_name && <p className="text-xs text-muted-foreground">{member.team_name}</p>}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={cn("text-sm font-medium", config.color)}>{config.label}</span>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" /> {formatDuration(member.status_started_at)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {teamStatus.length === 0 && <p className="text-center text-muted-foreground py-8">No team members found</p>}
        </CardContent>
      </Card>
    </div>
  );
}
