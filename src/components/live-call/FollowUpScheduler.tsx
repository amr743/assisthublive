import { useState } from 'react';
import { format } from 'date-fns';
import { CalendarDays, Clock, Plus, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

interface FollowUpSchedulerProps {
  customerId: string;
  customerName?: string;
  onScheduleCreated?: () => void;
}

export function FollowUpScheduler({ customerId, customerName, onScheduleCreated }: FollowUpSchedulerProps) {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [date, setDate] = useState<Date>();
  const [time, setTime] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSchedule = async () => {
    if (!date || !time || !user) {
      toast({
        title: "Missing Information",
        description: "Please select a date and time for the follow-up",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const dateStr = format(date, 'yyyy-MM-dd');

      const { data: fuData, error } = await supabase
        .from('follow_up_schedules')
        .insert({
          customer_id: customerId,
          agent_id: user.id,
          scheduled_date: dateStr,
          scheduled_time: time,
          notes: notes || null,
        })
        .select()
        .single();

      if (error) throw error;

      // Auto-create a game_plan_task so it shows on the Planner calendar
      try {
        // Find or create a plan for this date
        let planId: string;
        const { data: existingPlan } = await supabase
          .from('daily_game_plans')
          .select('id')
          .eq('user_id', user.id)
          .eq('plan_date', dateStr)
          .single();

        if (existingPlan) {
          planId = existingPlan.id;
        } else {
          const { data: newPlan, error: planError } = await supabase
            .from('daily_game_plans')
            .insert({
              user_id: user.id,
              created_by: user.id,
              plan_date: dateStr,
              plan_rules: { poolDistributions: [] },
            })
            .select()
            .single();

          if (planError) throw planError;
          planId = newPlan.id;
        }

        await supabase.from('game_plan_tasks').insert({
          plan_id: planId,
          user_id: user.id,
          title: `Follow-up: ${customerName || 'Customer'}`,
          description: notes || `Scheduled follow-up call`,
          task_type: 'follow_up',
          scheduled_time: time,
          estimated_duration_minutes: 15,
          priority: 0,
          status: 'pending',
          alarm_enabled: true,
          is_locked: true,
          source_type: 'follow_up',
          customer_id: customerId,
        });
      } catch (taskErr) {
        console.error('Failed to create planner task for follow-up:', taskErr);
      }

      toast({
        title: "Follow-up Scheduled",
        description: `Scheduled for ${format(date, 'MMM d, yyyy')} at ${time}`,
      });
      
      setIsOpen(false);
      setDate(undefined);
      setTime('');
      setNotes('');
      onScheduleCreated?.();
    } catch (error) {
      console.error('Schedule error:', error);
      toast({
        title: "Error",
        description: "Failed to schedule follow-up",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarDays className="h-4 w-4 text-primary" />
          Schedule Follow-up
        </CardTitle>
      </CardHeader>
      <CardContent>
        {!isOpen ? (
          <Button 
            variant="outline" 
            className="w-full gap-2"
            onClick={() => setIsOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Add Follow-up
          </Button>
        ) : (
          <div className="space-y-4">
            {/* Date Picker */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Date</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !date && "text-muted-foreground"
                    )}
                  >
                    <CalendarDays className="mr-2 h-4 w-4" />
                    {date ? format(date, 'PPP') : 'Pick a date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={setDate}
                    disabled={(date) => date < new Date()}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            {/* Time Picker */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Time</label>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <Input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="flex-1"
                />
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Notes (optional)</label>
              <Textarea
                placeholder="Add notes for this follow-up..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="min-h-[60px]"
              />
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              <Button
                variant="ghost"
                className="flex-1"
                onClick={() => {
                  setIsOpen(false);
                  setDate(undefined);
                  setTime('');
                  setNotes('');
                }}
              >
                Cancel
              </Button>
              <Button
                className="flex-1"
                onClick={handleSchedule}
                disabled={isSubmitting || !date || !time}
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : null}
                Schedule
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
