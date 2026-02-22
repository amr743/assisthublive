import { useState, useEffect, useCallback } from 'react';
import { Calendar as CalendarIcon, Clock, CheckSquare, AlertCircle, Timer, ChevronDown, ChevronRight } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { format, subDays } from 'date-fns';

interface HistoryPlan {
  id: string;
  plan_date: string;
  status: string;
  ai_generated: boolean;
  tasks: HistoryTask[];
  expanded: boolean;
}

interface HistoryTask {
  id: string;
  title: string;
  task_type: string;
  status: string;
  scheduled_time: string | null;
  estimated_duration_minutes: number | null;
  actual_start_time: string | null;
  actual_end_time: string | null;
  completed_at: string | null;
  priority: number | null;
}

const taskTypeColors: Record<string, string> = {
  'lead_work': 'bg-blue-500/10 text-blue-500 border-blue-500/30',
  'follow_up': 'bg-green-500/10 text-green-500 border-green-500/30',
  'ticket': 'bg-orange-500/10 text-orange-500 border-orange-500/30',
  'coaching': 'bg-purple-500/10 text-purple-500 border-purple-500/30',
  'monitoring': 'bg-indigo-500/10 text-indigo-500 border-indigo-500/30',
  'learning_report': 'bg-teal-500/10 text-teal-500 border-teal-500/30',
  'meeting': 'bg-cyan-500/10 text-cyan-500 border-cyan-500/30',
  'break': 'bg-rose-500/10 text-rose-500 border-rose-500/30',
  'manual': 'bg-gray-500/10 text-gray-500 border-gray-500/30',
};

export function PlanHistoryTab() {
  const [plans, setPlans] = useState<HistoryPlan[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPastPlans = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const today = new Date().toISOString().split('T')[0];

      // Fetch all past plans (not today)
      const { data: plansData, error } = await supabase
        .from('daily_game_plans')
        .select('id, plan_date, status, ai_generated')
        .eq('user_id', user.id)
        .lt('plan_date', today)
        .order('plan_date', { ascending: false })
        .limit(30);

      if (error) {
        console.error('Error fetching past plans:', error);
        return;
      }

      if (!plansData || plansData.length === 0) {
        setPlans([]);
        return;
      }

      // Fetch tasks for all plans
      const planIds = plansData.map(p => p.id);
      const { data: tasksData } = await supabase
        .from('game_plan_tasks')
        .select('id, title, task_type, status, scheduled_time, estimated_duration_minutes, actual_start_time, actual_end_time, completed_at, priority, plan_id')
        .in('plan_id', planIds)
        .order('scheduled_time', { ascending: true, nullsFirst: false });

      const historyPlans: HistoryPlan[] = plansData.map(p => ({
        ...p,
        status: p.status || 'active',
        ai_generated: p.ai_generated || false,
        tasks: (tasksData || []).filter(t => t.plan_id === p.id).map(t => ({
          id: t.id,
          title: t.title,
          task_type: t.task_type,
          status: t.status || 'pending',
          scheduled_time: t.scheduled_time,
          estimated_duration_minutes: t.estimated_duration_minutes,
          actual_start_time: t.actual_start_time,
          actual_end_time: t.actual_end_time,
          completed_at: t.completed_at,
          priority: t.priority,
        })),
        expanded: false,
      }));

      setPlans(historyPlans);
    } catch (err) {
      console.error('Error loading plan history:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // End-of-day archival: archive yesterday's plan if not yet archived
  const archiveYesterdayPlan = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const yesterday = format(subDays(new Date(), 1), 'yyyy-MM-dd');

      // Check if yesterday's plan exists
      const { data: yesterdayPlan } = await supabase
        .from('daily_game_plans')
        .select('id')
        .eq('user_id', user.id)
        .eq('plan_date', yesterday)
        .maybeSingle();

      if (!yesterdayPlan) return;

      // Check if already archived
      const { data: existingArchive } = await supabase
        .from('daily_game_plan_history')
        .select('id')
        .eq('plan_id', yesterdayPlan.id)
        .eq('event_type', 'archive')
        .maybeSingle();

      if (existingArchive) return;

      // Fetch tasks for the snapshot
      const { data: tasks } = await supabase
        .from('game_plan_tasks')
        .select('*')
        .eq('plan_id', yesterdayPlan.id);

      // Insert archive event
      await supabase
        .from('daily_game_plan_history')
        .insert({
          plan_id: yesterdayPlan.id,
          task_id: null,
          user_id: user.id,
          event_type: 'archive',
          before_state: null,
          after_state: { tasks: tasks || [], archived_at: new Date().toISOString() },
          changed_by: user.id,
        });
    } catch (err) {
      console.error('Error archiving yesterday plan:', err);
    }
  }, []);

  useEffect(() => {
    archiveYesterdayPlan();
    fetchPastPlans();
  }, [fetchPastPlans, archiveYesterdayPlan]);

  const toggleExpand = (planId: string) => {
    setPlans(prev => prev.map(p =>
      p.id === planId ? { ...p, expanded: !p.expanded } : p
    ));
  };

  const formatTime = (time: string | null) => {
    if (!time) return null;
    if (time.includes('T')) {
      return format(new Date(time), 'h:mm a');
    }
    const [hours, minutes] = time.split(':');
    const date = new Date();
    date.setHours(parseInt(hours), parseInt(minutes));
    return format(date, 'h:mm a');
  };

  if (loading) {
    return <div className="text-muted-foreground py-8 text-center">Loading plan history...</div>;
  }

  if (plans.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <CalendarIcon className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">No Past Plans</h3>
          <p className="text-muted-foreground text-center max-w-md">
            Your previous daily plans will appear here after each day ends.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {plans.map((plan) => {
        const completedCount = plan.tasks.filter(t => t.status === 'completed').length;
        const totalCount = plan.tasks.length;

        return (
          <Card key={plan.id}>
            <CardContent className="py-4">
              <div
                className="flex items-center justify-between cursor-pointer"
                onClick={() => toggleExpand(plan.id)}
              >
                <div className="flex items-center gap-3">
                  {plan.expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  <div>
                    <span className="font-medium">
                      {format(new Date(plan.plan_date + 'T00:00:00'), 'EEEE, MMM d, yyyy')}
                    </span>
                    {plan.ai_generated && (
                      <Badge variant="outline" className="ml-2 text-xs">AI Generated</Badge>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-muted-foreground">
                    {completedCount}/{totalCount} completed
                  </span>
                  {totalCount > 0 && (
                    <Badge variant={completedCount === totalCount ? 'default' : 'secondary'}>
                      {Math.round((completedCount / totalCount) * 100)}%
                    </Badge>
                  )}
                </div>
              </div>

              {plan.expanded && (
                <div className="mt-4 space-y-2 pl-7">
                  {plan.tasks.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No tasks were recorded for this day.</p>
                  ) : (
                    plan.tasks.map((task) => (
                      <div key={task.id} className="rounded-md border p-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          {task.status === 'completed' ? (
                            <CheckSquare className="h-4 w-4 text-green-500" />
                          ) : (
                            <AlertCircle className="h-4 w-4 text-muted-foreground" />
                          )}
                          <span className={`font-medium text-sm ${task.status === 'completed' ? 'line-through text-muted-foreground' : ''}`}>
                            {task.title}
                          </span>
                          <Badge variant="outline" className={`text-xs ${taskTypeColors[task.task_type] || ''}`}>
                            {task.task_type.replace(/_/g, ' ')}
                          </Badge>
                          <Badge variant={task.status === 'completed' ? 'default' : 'secondary'} className="text-xs">
                            {task.status}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                          {task.scheduled_time && (
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              Scheduled: {formatTime(task.scheduled_time)}
                            </span>
                          )}
                          {task.estimated_duration_minutes && (
                            <span className="flex items-center gap-1">
                              <Timer className="h-3 w-3" />
                              {task.estimated_duration_minutes} min
                            </span>
                          )}
                          {task.actual_start_time && (
                            <span className="text-blue-500">
                              Started: {format(new Date(task.actual_start_time), 'h:mm a')}
                            </span>
                          )}
                          {task.actual_end_time && (
                            <span className="text-green-500">
                              Ended: {format(new Date(task.actual_end_time), 'h:mm a')}
                            </span>
                          )}
                          {task.completed_at && !task.actual_end_time && (
                            <span className="text-green-500">
                              Completed: {format(new Date(task.completed_at), 'h:mm a')}
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
