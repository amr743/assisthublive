import { useState, useEffect } from 'react';
import { Circle, Coffee, UtensilsCrossed, Users, Headphones, MonitorOff, Clock, Timer } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

type UserStatusType = 'unavailable' | 'available' | 'coaching' | 'break_15' | 'lunch_60' | 'management_activity';

const statusConfig: Record<UserStatusType, { label: string; icon: React.ReactNode; color: string; bgColor: string; productive: boolean }> = {
  unavailable: { label: 'Unavailable', icon: <MonitorOff className="h-4 w-4" />, color: 'text-muted-foreground', bgColor: 'bg-muted', productive: false },
  available: { label: 'Available', icon: <Circle className="h-4 w-4" />, color: 'text-emerald-500', bgColor: 'bg-emerald-100 dark:bg-emerald-950', productive: true },
  coaching: { label: 'Coaching', icon: <Users className="h-4 w-4" />, color: 'text-blue-500', bgColor: 'bg-blue-100 dark:bg-blue-950', productive: true },
  break_15: { label: 'Break', icon: <Coffee className="h-4 w-4" />, color: 'text-amber-500', bgColor: 'bg-amber-100 dark:bg-amber-950', productive: false },
  lunch_60: { label: 'Lunch', icon: <UtensilsCrossed className="h-4 w-4" />, color: 'text-orange-500', bgColor: 'bg-orange-100 dark:bg-orange-950', productive: false },
  management_activity: { label: 'Management', icon: <Headphones className="h-4 w-4" />, color: 'text-purple-500', bgColor: 'bg-purple-100 dark:bg-purple-950', productive: true },
};

interface AUXMember {
  user_id: string;
  name: string;
  crm_name: string;
  status: UserStatusType;
  status_started_at: string;
}

export function AUXScheduleView() {
  const { user, role } = useAuth();
  const [members, setMembers] = useState<AUXMember[]>([]);
  const [tick, setTick] = useState(0);

  const isTeamLeaderPlus = ['team_leader', 'operation_manager', 'business_line_manager', 'admin'].includes(role);

  useEffect(() => {
    fetchAUXStatus();
    const channel = supabase
      .channel('aux_status_live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_status' }, () => {
        fetchAUXStatus();
      })
      .subscribe();

    // Live seconds counter
    const timer = setInterval(() => setTick(t => t + 1), 1000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(timer);
    };
  }, [user]);

  const fetchAUXStatus = async () => {
    if (!user) return;

    const { data: statusData } = await supabase
      .from('user_status')
      .select('user_id, status, status_started_at');

    if (!statusData) return;

    const userIds = statusData.map(s => s.user_id);
    const { data: profiles } = await supabase
      .from('profiles')
      .select('user_id, name, crm_name')
      .in('user_id', userIds);

    const profileMap = new Map((profiles || []).map(p => [p.user_id, p]));

    const enriched: AUXMember[] = statusData.map(s => ({
      user_id: s.user_id,
      name: profileMap.get(s.user_id)?.name || 'Unknown',
      crm_name: profileMap.get(s.user_id)?.crm_name || '',
      status: s.status as UserStatusType,
      status_started_at: s.status_started_at,
    }));

    // If agent, show only self
    if (!isTeamLeaderPlus) {
      setMembers(enriched.filter(m => m.user_id === user.id));
    } else {
      setMembers(enriched.sort((a, b) => a.name.localeCompare(b.name)));
    }
  };

  const formatElapsed = (startTime: string) => {
    const start = new Date(startTime);
    const now = new Date();
    const diffSec = Math.max(0, Math.floor((now.getTime() - start.getTime()) / 1000));
    const hours = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;
    if (hours > 0) return `${hours}h ${mins}m ${secs}s`;
    if (mins > 0) return `${mins}m ${secs}s`;
    return `${secs}s`;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Timer className="h-5 w-5" />
          AUX Status Monitor
        </CardTitle>
        <CardDescription>
          {isTeamLeaderPlus ? 'Live AUX status for all team members' : 'Your current AUX status'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {members.map((member) => {
            const config = statusConfig[member.status];
            return (
              <div key={member.user_id} className={cn("p-4 rounded-lg border flex items-center justify-between", config.bgColor)}>
                <div className="flex items-center gap-3">
                  <div className={cn("p-2 rounded-full bg-background", config.color)}>
                    {config.icon}
                  </div>
                  <div>
                    <p className="font-medium text-sm">{member.crm_name || member.name}</p>
                    <Badge variant="outline" className={cn("text-xs mt-1", config.color)}>
                      {config.label}
                    </Badge>
                  </div>
                </div>
                <div className="text-right">
                  <div className={cn("text-lg font-mono font-bold", config.color)}>
                    {formatElapsed(member.status_started_at)}
                  </div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {config.productive ? 'Productive' : 'Non-productive'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {members.length === 0 && (
          <p className="text-center text-muted-foreground py-8">No AUX status data available</p>
        )}
      </CardContent>
    </Card>
  );
}
