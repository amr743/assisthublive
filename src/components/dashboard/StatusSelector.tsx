import { useState, useEffect } from 'react';
import { Circle, Coffee, UtensilsCrossed, Users, Headphones, MonitorOff, Clock } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

type UserStatusType = 'unavailable' | 'available' | 'coaching' | 'break_15' | 'lunch_60' | 'management_activity';

const statusConfig: Record<UserStatusType, { label: string; icon: React.ReactNode; color: string }> = {
  unavailable: { label: 'Unavailable', icon: <MonitorOff className="h-4 w-4" />, color: 'text-muted-foreground' },
  available: { label: 'Available', icon: <Circle className="h-4 w-4 fill-emerald-500" />, color: 'text-emerald-500' },
  coaching: { label: 'Coaching', icon: <Users className="h-4 w-4" />, color: 'text-blue-500' },
  break_15: { label: 'Break (15m)', icon: <Coffee className="h-4 w-4" />, color: 'text-amber-500' },
  lunch_60: { label: 'Lunch (1hr)', icon: <UtensilsCrossed className="h-4 w-4" />, color: 'text-orange-500' },
  management_activity: { label: 'Management', icon: <Headphones className="h-4 w-4" />, color: 'text-purple-500' },
};

function formatElapsed(startTime: string | null, now: number): string {
  if (!startTime) return '';
  const start = new Date(startTime).getTime();
  const diffMs = now - start;
  if (diffMs < 0) return '0:00';
  const totalSecs = Math.floor(diffMs / 1000);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function StatusSelector() {
  const { user, role } = useAuth();
  const [status, setStatus] = useState<UserStatusType>('unavailable');
  const [statusStartedAt, setStatusStartedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [now, setNow] = useState(Date.now());

  const isManager = ['team_leader', 'operation_manager', 'business_line_manager', 'admin'].includes(role);

  // Real-time clock tick every second
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (user) {
      fetchStatus();
    }
  }, [user]);

  const fetchStatus = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('user_status')
      .select('status, status_started_at')
      .eq('user_id', user.id)
      .single();

    if (!error && data) {
      setStatus(data.status as UserStatusType);
      setStatusStartedAt(data.status_started_at);
    } else if (error?.code === 'PGRST116') {
      // No status record, create one
      const startedAt = new Date().toISOString();
      await supabase.from('user_status').insert({ user_id: user.id, status: 'unavailable', status_started_at: startedAt });
      setStatusStartedAt(startedAt);
    }
  };

  const handleStatusChange = async (newStatus: UserStatusType) => {
    if (!user) return;
    setIsLoading(true);

    const startedAt = new Date().toISOString();
    const { error } = await supabase
      .from('user_status')
      .upsert({
        user_id: user.id,
        status: newStatus,
        status_started_at: startedAt,
      }, { onConflict: 'user_id' });

    if (error) {
      toast.error('Failed to update status');
      console.error(error);
    } else {
      setStatus(newStatus);
      setStatusStartedAt(startedAt);
      toast.success(`Status changed to ${statusConfig[newStatus].label}`);
    }
    setIsLoading(false);
  };

  const availableStatuses = Object.entries(statusConfig).filter(([key]) => {
    if (key === 'management_activity' && !isManager) return false;
    return true;
  });

  const currentConfig = statusConfig[status];
  const elapsedTime = formatElapsed(statusStartedAt, now);

  return (
    <div className="flex items-center gap-2">
      {/* Live timer display */}
      {statusStartedAt && status !== 'unavailable' && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums bg-muted/50 rounded px-2 py-1">
          <Clock className="h-3 w-3" />
          {elapsedTime}
        </div>
      )}
      <Select value={status} onValueChange={(val) => handleStatusChange(val as UserStatusType)} disabled={isLoading}>
        <SelectTrigger className="w-44">
          <SelectValue>
            <div className={cn("flex items-center gap-2", currentConfig.color)}>
              {currentConfig.icon}
              <span>{currentConfig.label}</span>
            </div>
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {availableStatuses.map(([key, config]) => (
            <SelectItem key={key} value={key}>
              <div className={cn("flex items-center gap-2", config.color)}>
                {config.icon}
                <span>{config.label}</span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
