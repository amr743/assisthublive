import { useState, useEffect, useRef, useCallback } from 'react';
import { Circle, Coffee, UtensilsCrossed, Users, Headphones, MonitorOff, Clock, Activity } from 'lucide-react';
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

interface OccupancySummary {
  available: number;
  unavailable: number;
  coaching: number;
  break: number;
  lunch: number;
  total: number;
}

function useRealtimeClock() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);
  return now;
}

function formatDurationLive(startTime: string, now: number) {
  const start = new Date(startTime).getTime();
  const diffMs = now - start;
  if (diffMs < 0) return '0m 0s';
  const totalSecs = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;
  if (hours > 0) return `${hours}h ${mins}m ${secs}s`;
  return `${mins}m ${secs}s`;
}

export function OccupancyDashboard() {
  const { user } = useAuth();
  const [teamStatus, setTeamStatus] = useState<TeamMemberStatus[]>([]);
  const [summary, setSummary] = useState<OccupancySummary>({
    available: 0, unavailable: 0, coaching: 0, break: 0, lunch: 0, total: 0
  });
  const now = useRealtimeClock();

  useEffect(() => {
    fetchTeamStatus();

    // Set up realtime subscription
    const channel = supabase
      .channel('user_status_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_status' }, () => {
        fetchTeamStatus();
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
      .select(`
        user_id,
        status,
        status_started_at
      `);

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
    const newSummary: OccupancySummary = {
      available: enrichedStatus.filter(s => s.status === 'available').length,
      unavailable: enrichedStatus.filter(s => s.status === 'unavailable').length,
      coaching: enrichedStatus.filter(s => s.status === 'coaching').length,
      break: enrichedStatus.filter(s => s.status === 'break_15').length,
      lunch: enrichedStatus.filter(s => s.status === 'lunch_60').length,
      total: enrichedStatus.length,
    };
    setSummary(newSummary);
  };

  const occupancyRate = summary.total > 0
    ? Math.round((summary.available / summary.total) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold mb-4">Team Occupancy</h2>
        <p className="text-muted-foreground text-sm mb-6">
          Real-time status of team members and occupancy tracking
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
        <Card className="col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Occupancy Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-primary">{occupancyRate}%</div>
            <Progress value={occupancyRate} className="h-2 mt-2" />
            <p className="text-xs text-muted-foreground mt-1">
              {summary.available} of {summary.total} agents available
            </p>
          </CardContent>
        </Card>

        <Card className={cn("border-l-4 border-l-emerald-500")}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-emerald-600">Available</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.available}</div>
          </CardContent>
        </Card>

        <Card className={cn("border-l-4 border-l-blue-500")}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-600">Coaching</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.coaching}</div>
          </CardContent>
        </Card>

        <Card className={cn("border-l-4 border-l-amber-500")}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-amber-600">On Break</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.break + summary.lunch}</div>
          </CardContent>
        </Card>

        <Card className={cn("border-l-4 border-l-muted-foreground")}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Unavailable</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.unavailable}</div>
          </CardContent>
        </Card>
      </div>

      {/* Team Status List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Team Members Status
          </CardTitle>
          <CardDescription>Real-time status with live duration counting</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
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
                    <div className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                      <Clock className="h-3 w-3" />
                      {formatDurationLive(member.status_started_at, now)}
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
