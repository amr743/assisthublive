import { useState, useEffect } from 'react';
import { CheckCircle, Circle, Coffee, UtensilsCrossed, Users, Headphones, MonitorOff, Clock, Activity, ListChecks, Target } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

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

interface ConformanceSummary {
  tasksCompleted: number;
  tasksTotal: number;
  conformanceRate: number;
  tasksOnTime: number;
  tasksRescheduled: number;
  productivityScore: number;
}

const getTaskDueBoundary = (scheduledTime: string | null, estimatedDurationMinutes: number | null) => {
  if (!scheduledTime) return null;

  const scheduledDateTime = scheduledTime.includes('T')
    ? new Date(scheduledTime)
    : new Date(`${new Date().toISOString().split('T')[0]}T${scheduledTime}`);

  const duration = estimatedDurationMinutes || 0;
  return new Date(scheduledDateTime.getTime() + (duration * 60000));
};

const isCompletionOverdue = (task: {
  scheduled_time: string | null;
  estimated_duration_minutes: number | null;
  actual_end_time: string | null;
  completed_at: string | null;
  status: string;
}) => {
  const dueBoundary = getTaskDueBoundary(task.scheduled_time, task.estimated_duration_minutes);
  if (!dueBoundary) return false;

  const completedAt = task.actual_end_time || task.completed_at;
  if (completedAt) return new Date(completedAt) > dueBoundary;

  return task.status !== 'completed' && new Date() > dueBoundary;
};

interface StatusSummary {
  available: number;
  unavailable: number;
  coaching: number;
  break: number;
  lunch: number;
  total: number;
}

export function ConformanceDashboard() {
  const { user } = useAuth();
  const [teamStatus, setTeamStatus] = useState<TeamMemberStatus[]>([]);
  const [statusSummary, setStatusSummary] = useState<StatusSummary>({
    available: 0, unavailable: 0, coaching: 0, break: 0, lunch: 0, total: 0
  });
  const [conformance, setConformance] = useState<ConformanceSummary>({
    tasksCompleted: 0, tasksTotal: 0, conformanceRate: 0, tasksOnTime: 0, tasksRescheduled: 0, productivityScore: 0
  });

  useEffect(() => {
    fetchTeamStatus();
    fetchTaskConformance();
    
    // Set up realtime subscription
    const channel = supabase
      .channel('conformance_status_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_status' }, () => {
        fetchTeamStatus();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_plan_tasks' }, () => {
        fetchTaskConformance();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const fetchTeamStatus = async () => {
    // Fetch all user statuses with profile info
    const { data: statusData } = await supabase
      .from('user_status')
      .select('user_id, status, status_started_at');

    if (!statusData) return;

    // Fetch profiles separately
    const userIds = statusData.map(s => s.user_id);
    const { data: profiles } = await supabase
      .from('profiles')
      .select('user_id, name, team_id')
      .in('user_id', userIds);

    const { data: teams } = await supabase
      .from('teams')
      .select('id, name');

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

    // Calculate summary
    const newSummary: StatusSummary = {
      available: enrichedStatus.filter(s => s.status === 'available').length,
      unavailable: enrichedStatus.filter(s => s.status === 'unavailable').length,
      coaching: enrichedStatus.filter(s => s.status === 'coaching').length,
      break: enrichedStatus.filter(s => s.status === 'break_15').length,
      lunch: enrichedStatus.filter(s => s.status === 'lunch_60').length,
      total: enrichedStatus.length,
    };
    setStatusSummary(newSummary);
  };

  const fetchTaskConformance = async () => {
    // Get today's date
    const today = new Date().toISOString().split('T')[0];
    
    // Fetch tasks from daily game plan for today with additional fields
    const { data: tasks } = await supabase
      .from('game_plan_tasks')
      .select('id, status, completed_at, actual_end_time, scheduled_time, estimated_duration_minutes, rolled_from_date')
      .gte('created_at', `${today}T00:00:00`)
      .lte('created_at', `${today}T23:59:59`);

    if (tasks) {
      const completed = tasks.filter(t => t.status === 'completed').length;
      const total = tasks.length;
      const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
      const onTime = tasks.filter(t => t.status === 'completed' && !isCompletionOverdue(t)).length;
      const rescheduled = tasks.filter(t => t.rolled_from_date !== null).length;
      const productivityScore = completed > 0 ? Math.round((onTime / completed) * 100) : 0;
      
      setConformance({
        tasksCompleted: completed,
        tasksTotal: total,
        conformanceRate: rate,
        tasksOnTime: onTime,
        tasksRescheduled: rescheduled,
        productivityScore
      });
    }
  };

  const formatDuration = (startTime: string) => {
    const start = new Date(startTime);
    const now = new Date();
    const diffMs = now.getTime() - start.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 60) return `${diffMins}m`;
    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return `${hours}h ${mins}m`;
  };

  const occupancyRate = statusSummary.total > 0 
    ? Math.round((statusSummary.available / statusSummary.total) * 100) 
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold mb-4">Conformance Dashboard</h2>
        <p className="text-muted-foreground text-sm mb-6">
          Task completion from Daily Game Plan and real-time team status
        </p>
      </div>

      {/* Task Conformance */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <ListChecks className="h-4 w-4" />
              Task Conformance Rate
            </CardTitle>
            <CardDescription>Daily Game Plan completion</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <div className={cn(
                "text-4xl font-bold",
                conformance.conformanceRate >= 80 ? 'text-emerald-500' :
                conformance.conformanceRate >= 60 ? 'text-amber-500' : 'text-destructive'
              )}>
                {conformance.conformanceRate}%
              </div>
              <span className="text-muted-foreground text-sm">
                ({conformance.tasksCompleted} of {conformance.tasksTotal} tasks)
              </span>
            </div>
            <Progress value={conformance.conformanceRate} className="h-3 mt-4" />
            <div className="flex justify-between mt-2 text-xs text-muted-foreground">
              <span>Target: 80%</span>
              <span>
                {conformance.conformanceRate >= 80 ? (
                  <span className="text-emerald-500 flex items-center gap-1">
                    <CheckCircle className="h-3 w-3" /> On Track
                  </span>
                ) : (
                  <span className="text-amber-500 flex items-center gap-1">
                    <Target className="h-3 w-3" /> Below Target
                  </span>
                )}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Agent Availability
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-primary">{occupancyRate}%</div>
            <Progress value={occupancyRate} className="h-2 mt-2" />
            <p className="text-xs text-muted-foreground mt-2">
              {statusSummary.available} of {statusSummary.total} available
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Productivity Metrics */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Target className="h-4 w-4" />
            Productivity Score
          </CardTitle>
          <CardDescription>On-time task completion rate</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-baseline gap-4">
            <div className={cn(
              "text-4xl font-bold",
              conformance.productivityScore >= 80 ? 'text-emerald-500' :
              conformance.productivityScore >= 60 ? 'text-amber-500' : 'text-destructive'
            )}>
              {conformance.productivityScore}%
            </div>
            <div className="flex gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <CheckCircle className="h-3 w-3 text-emerald-500" />
                On-time: {conformance.tasksOnTime}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3 text-amber-500" />
                Rescheduled: {conformance.tasksRescheduled}
              </span>
            </div>
          </div>
          <Progress value={conformance.productivityScore} className="h-2 mt-4" />
        </CardContent>
      </Card>

      {/* Status Summary Cards */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card className={cn("border-l-4 border-l-emerald-500")}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-emerald-600">Available</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statusSummary.available}</div>
          </CardContent>
        </Card>

        <Card className={cn("border-l-4 border-l-blue-500")}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-600">Coaching</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statusSummary.coaching}</div>
          </CardContent>
        </Card>

        <Card className={cn("border-l-4 border-l-amber-500")}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-amber-600">On Break</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statusSummary.break}</div>
          </CardContent>
        </Card>

        <Card className={cn("border-l-4 border-l-orange-500")}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-orange-600">Lunch</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statusSummary.lunch}</div>
          </CardContent>
        </Card>

        <Card className={cn("border-l-4 border-l-muted-foreground")}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Unavailable</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statusSummary.unavailable}</div>
          </CardContent>
        </Card>
      </div>

      {/* Real-time Team Status Grid */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Real-Time Team Status
          </CardTitle>
          <CardDescription>Live view of team member status with duration</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {teamStatus.map((member) => {
              const config = statusConfig[member.status];
              return (
                <div
                  key={member.user_id}
                  className={cn("p-3 rounded-lg border flex items-center justify-between", config.bgColor)}
                >
                  <div className="flex items-center gap-3">
                    <div className={cn("p-2 rounded-full bg-background", config.color)}>
                      {config.icon}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{member.name}</p>
                      {member.team_name && (
                        <p className="text-xs text-muted-foreground">{member.team_name}</p>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={cn("text-sm font-medium", config.color)}>{config.label}</span>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {formatDuration(member.status_started_at)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {teamStatus.length === 0 && (
            <p className="text-center text-muted-foreground py-8">No team members found</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
