import { useEffect, useMemo, useState } from 'react';
import { Activity, Circle, Clock, Coffee, Headphones, MonitorOff, Users, UtensilsCrossed } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type UserStatusType = 'unavailable' | 'available' | 'coaching' | 'break_15' | 'lunch_60' | 'management_activity';

const PRODUCTIVE_AUX_STATUSES: UserStatusType[] = ['coaching', 'management_activity'];
const ALL_FILTER = '__all__';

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
  team_id?: string | null;
  utilizationPct: number;
  productiveAuxSeconds: number;
  shiftSeconds: number;
}

interface OccupancySummary {
  available: number;
  unavailable: number;
  coaching: number;
  break: number;
  lunch: number;
  total: number;
  avgUtilization: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const getDayStartIso = () => {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now.toISOString();
};

const secondsBetween = (start: string, end: string) => Math.max(0, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 1000));

export function OccupancyDashboard() {
  const { user, role, profile } = useAuth();
  const [teamStatus, setTeamStatus] = useState<TeamMemberStatus[]>([]);
  const [summary, setSummary] = useState<OccupancySummary>({
    available: 0, unavailable: 0, coaching: 0, break: 0, lunch: 0, total: 0, avgUtilization: 0,
  });
  const [nameFilter, setNameFilter] = useState('');
  const [teamFilter, setTeamFilter] = useState(ALL_FILTER);
  const [statusFilter, setStatusFilter] = useState<UserStatusType | typeof ALL_FILTER>(ALL_FILTER);
  const [timerTick, setTimerTick] = useState(0);

  useEffect(() => {
    fetchTeamStatus();

    const channel = supabase
      .channel('user_status_and_history_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_status' }, fetchTeamStatus)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_status_history' }, fetchTeamStatus)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, role, profile?.team_id]);

  useEffect(() => {
    const timer = setInterval(() => setTimerTick(prev => prev + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchScopedMemberIds = async () => {
    if (!user) return null;

    if (role === 'team_leader') {
      const [hierarchyRes, teamRes] = await Promise.all([
        supabase.rpc('get_hierarchy_members', { _user_id: user.id }),
        profile?.team_id ? supabase.rpc('get_team_member_ids', { _team_id: profile.team_id }) : Promise.resolve({ data: [] as string[] }),
      ]);

      return Array.from(new Set([...(hierarchyRes.data || []), ...(teamRes.data || []), user.id]));
    }

    return null;
  };

  const fetchTeamStatus = async () => {
    const scopedMemberIds = await fetchScopedMemberIds();

    let statusQuery = supabase
      .from('user_status')
      .select('user_id, status, status_started_at');

    if (scopedMemberIds && scopedMemberIds.length > 0) {
      statusQuery = statusQuery.in('user_id', scopedMemberIds);
    }

    const { data: statusData } = await statusQuery;
    if (!statusData || statusData.length === 0) {
      setTeamStatus([]);
      setSummary({ available: 0, unavailable: 0, coaching: 0, break: 0, lunch: 0, total: 0, avgUtilization: 0 });
      return;
    }

    const userIds = statusData.map(s => s.user_id);
    const shiftWindowStart = getDayStartIso();

    const [profilesRes, teamsRes, historyRes, metricsRes] = await Promise.all([
      supabase.from('profiles').select('user_id, name, team_id').in('user_id', userIds),
      supabase.from('teams').select('id, name'),
      supabase
        .from('user_status_history')
        .select('user_id, status, started_at, ended_at')
        .in('user_id', userIds)
        .gte('started_at', shiftWindowStart),
      supabase
        .from('agent_metrics')
        .select('user_id, period_start, period_end')
        .in('user_id', userIds)
        .order('period_end', { ascending: false }),
    ]);

    const profileMap = new Map(profilesRes.data?.map(p => [p.user_id, p]) || []);
    const teamMap = new Map(teamsRes.data?.map(t => [t.id, t.name]) || []);

    const metricsMap = new Map<string, { period_start: string; period_end: string }>();
    for (const row of metricsRes.data || []) {
      if (!metricsMap.has(row.user_id)) {
        metricsMap.set(row.user_id, { period_start: row.period_start, period_end: row.period_end });
      }
    }

    const historyMap = new Map<string, Array<{ status: UserStatusType; started_at: string; ended_at: string | null }>>();
    for (const row of historyRes.data || []) {
      const list = historyMap.get(row.user_id) || [];
      list.push({
        status: row.status as UserStatusType,
        started_at: row.started_at,
        ended_at: row.ended_at,
      });
      historyMap.set(row.user_id, list);
    }

    const nowIso = new Date().toISOString();

    const enrichedStatus: TeamMemberStatus[] = statusData.map(s => {
      const profileRow = profileMap.get(s.user_id);
      const metricShift = metricsMap.get(s.user_id);
      const shiftStart = metricShift?.period_start || shiftWindowStart;
      const shiftEnd = metricShift?.period_end || nowIso;
      const effectiveShiftEnd = new Date(shiftEnd) > new Date(nowIso) ? nowIso : shiftEnd;
      const shiftSeconds = Math.max(1, secondsBetween(shiftStart, effectiveShiftEnd));

      const historyRows = historyMap.get(s.user_id) || [];
      const productiveAuxSecondsFromHistory = historyRows.reduce((sum, h) => {
        if (!PRODUCTIVE_AUX_STATUSES.includes(h.status)) return sum;
        const eventEnd = h.ended_at || nowIso;
        const boundedStart = new Date(Math.max(new Date(h.started_at).getTime(), new Date(shiftStart).getTime())).toISOString();
        const boundedEnd = new Date(Math.min(new Date(eventEnd).getTime(), new Date(effectiveShiftEnd).getTime())).toISOString();
        if (new Date(boundedEnd) <= new Date(boundedStart)) return sum;
        return sum + secondsBetween(boundedStart, boundedEnd);
      }, 0);

      const liveContribution = PRODUCTIVE_AUX_STATUSES.includes(s.status as UserStatusType)
        ? secondsBetween(s.status_started_at, nowIso)
        : 0;

      const productiveAuxSeconds = clamp(
        Math.max(productiveAuxSecondsFromHistory, liveContribution),
        0,
        shiftSeconds,
      );

      return {
        user_id: s.user_id,
        name: profileRow?.name || 'Unknown',
        status: s.status as UserStatusType,
        status_started_at: s.status_started_at,
        team_id: profileRow?.team_id,
        team_name: profileRow?.team_id ? teamMap.get(profileRow.team_id) : undefined,
        productiveAuxSeconds,
        shiftSeconds,
        utilizationPct: Math.round((productiveAuxSeconds / shiftSeconds) * 100),
      };
    });

    setTeamStatus(enrichedStatus);

    const avgUtilization = enrichedStatus.length > 0
      ? Math.round(enrichedStatus.reduce((sum, item) => sum + item.utilizationPct, 0) / enrichedStatus.length)
      : 0;

    setSummary({
      available: enrichedStatus.filter(s => s.status === 'available').length,
      unavailable: enrichedStatus.filter(s => s.status === 'unavailable').length,
      coaching: enrichedStatus.filter(s => s.status === 'coaching').length,
      break: enrichedStatus.filter(s => s.status === 'break_15').length,
      lunch: enrichedStatus.filter(s => s.status === 'lunch_60').length,
      total: enrichedStatus.length,
      avgUtilization,
    });
  };

  const formatDuration = (startTime: string) => {
    const diffMins = Math.floor((Date.now() - new Date(startTime).getTime()) / 60000);
    if (diffMins < 60) return `${diffMins}m`;
    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return `${hours}h ${mins}m`;
  };

  const occupancyRate = summary.total > 0 ? Math.round((summary.available / summary.total) * 100) : 0;

  const filteredTeamStatus = useMemo(() => {
    const normalizedNameFilter = nameFilter.trim().toLowerCase();
    return teamStatus.filter(member => {
      const matchesName = !normalizedNameFilter || member.name.toLowerCase().includes(normalizedNameFilter);
      const matchesTeam = teamFilter === ALL_FILTER || member.team_id === teamFilter;
      const matchesStatus = statusFilter === ALL_FILTER || member.status === statusFilter;
      return matchesName && matchesTeam && matchesStatus;
    });
  }, [teamStatus, nameFilter, teamFilter, statusFilter]);

  const uniqueTeams = Array.from(
    new Map(
      teamStatus
        .filter(member => member.team_id && member.team_name)
        .map(member => [member.team_id as string, member.team_name as string]),
    ),
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold mb-4">AUX & Utilization</h2>
        <p className="text-muted-foreground text-sm mb-6">
          Utilization is calculated as productive AUX time (coaching + management) divided by shift time.
        </p>
      </div>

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
            <p className="text-xs text-muted-foreground mt-1">{summary.available} of {summary.total} agents available</p>
          </CardContent>
        </Card>

        <Card className="col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Avg Utilization</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-indigo-500">{summary.avgUtilization}%</div>
            <Progress value={summary.avgUtilization} className="h-2 mt-2" />
            <p className="text-xs text-muted-foreground mt-1">Productive AUX / shift time</p>
          </CardContent>
        </Card>

        <Card className={cn('border-l-4 border-l-emerald-500')}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-emerald-600">Available</CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{summary.available}</div></CardContent>
        </Card>

        <Card className={cn('border-l-4 border-l-amber-500')}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-amber-600">On Break</CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{summary.break + summary.lunch}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" />Team Members Status</CardTitle>
          <CardDescription>Filter by agent, team, and status. Live AUX timer updates every second.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            <Input
              placeholder="Search by agent name"
              value={nameFilter}
              onChange={(e) => setNameFilter(e.target.value)}
            />
            <Select value={teamFilter} onValueChange={setTeamFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by team" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_FILTER}>All teams</SelectItem>
                {uniqueTeams.map(([teamId, teamName]) => (
                  <SelectItem key={teamId} value={teamId}>{teamName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as UserStatusType | typeof ALL_FILTER)}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_FILTER}>All statuses</SelectItem>
                {Object.entries(statusConfig).map(([key, config]) => (
                  <SelectItem key={key} value={key}>{config.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
            {filteredTeamStatus.map((member) => {
              const config = statusConfig[member.status];
              const liveAuxSeconds = member.status === 'available' ? 0 : Math.max(0, Math.round((Date.now() - new Date(member.status_started_at).getTime()) / 1000));
              return (
                <div key={member.user_id} className={cn('p-3 rounded-lg border flex items-center justify-between', config.bgColor)}>
                  <div className="flex items-center gap-3">
                    <div className={cn('p-2 rounded-full bg-background', config.color)}>{config.icon}</div>
                    <div>
                      <p className="font-medium text-sm">{member.name}</p>
                      {member.team_name && <p className="text-xs text-muted-foreground">{member.team_name}</p>}
                      <p className="text-xs text-muted-foreground">Utilization: {member.utilizationPct}%</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={cn('text-sm font-medium', config.color)}>{config.label}</span>
                    <div className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {formatDuration(member.status_started_at)}
                    </div>
                    <div className="text-xs text-muted-foreground">AUX Timer: {liveAuxSeconds}s</div>
                  </div>
                </div>
              );
            })}
          </div>
          {filteredTeamStatus.length === 0 && <p className="text-center text-muted-foreground py-8">No team members found</p>}
          <span className="hidden">{timerTick}</span>
        </CardContent>
      </Card>
    </div>
  );
}
