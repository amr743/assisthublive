import { useState, useEffect } from 'react';
import { Circle, Coffee, UtensilsCrossed, Users, Headphones, MonitorOff } from 'lucide-react';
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

export function StatusSelector() {
  const { user, role } = useAuth();
  const [status, setStatus] = useState<UserStatusType>('unavailable');
  const [isLoading, setIsLoading] = useState(false);

  const isManager = ['team_leader', 'operation_manager', 'business_line_manager', 'admin'].includes(role);

  useEffect(() => {
    if (user) {
      fetchStatus();
    }
  }, [user]);

  const fetchStatus = async () => {
    if (!user) return;
    
    const { data, error } = await supabase
      .from('user_status')
      .select('status')
      .eq('user_id', user.id)
      .single();

    if (!error && data) {
      setStatus(data.status as UserStatusType);
    } else if (error?.code === 'PGRST116') {
      // No status record, create one
      await supabase.from('user_status').insert({ user_id: user.id, status: 'unavailable' });
    }
  };

  const handleStatusChange = async (newStatus: UserStatusType) => {
    if (!user) return;
    setIsLoading(true);

    const { error } = await supabase
      .from('user_status')
      .upsert({ 
        user_id: user.id, 
        status: newStatus,
        status_started_at: new Date().toISOString()
      }, { onConflict: 'user_id' });

    if (error) {
      toast.error('Failed to update status');
      console.error(error);
    } else {
      setStatus(newStatus);
      toast.success(`Status changed to ${statusConfig[newStatus].label}`);
    }
    setIsLoading(false);
  };

  const availableStatuses = Object.entries(statusConfig).filter(([key]) => {
    if (key === 'management_activity' && !isManager) return false;
    return true;
  });

  const currentConfig = statusConfig[status];

  return (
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
  );
}
