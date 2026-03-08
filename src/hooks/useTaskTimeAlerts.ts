import { useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

/**
 * Schedules client-side notifications at actual task start and end times.
 * When a task's scheduled_time arrives → inserts a "task_start" notification.
 * When scheduled_time + duration arrives → inserts a "task_due" notification.
 * The existing realtime subscription in NotificationBell picks up the INSERT
 * and plays the alarm sound.
 *
 * Key fixes:
 * - Queries tasks via plan_date (not created_at) so plans published yesterday for today still fire.
 * - Respects the alarm_enabled flag on each task.
 * - Shows a visual toast fallback so alerts are never missed even without sound.
 */
export function useTaskTimeAlerts() {
  const { user } = useAuth();
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const firedRef = useRef<Set<string>>(new Set());

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };

  useEffect(() => {
    if (!user?.id) return;

    const scheduleAlerts = async () => {
      clearTimers();

      const today = new Date().toISOString().split('T')[0];
      const now = new Date();

      // 1. Get today's plans for this user
      const { data: plans } = await supabase
        .from('daily_game_plans')
        .select('id')
        .eq('user_id', user.id)
        .eq('plan_date', today);

      if (!plans || plans.length === 0) return;

      const planIds = plans.map(p => p.id);

      // 2. Get incomplete tasks from today's plans that have a scheduled time
      const { data: tasks } = await supabase
        .from('game_plan_tasks')
        .select('id, title, user_id, scheduled_time, estimated_duration_minutes, status, alarm_enabled')
        .eq('user_id', user.id)
        .in('plan_id', planIds)
        .neq('status', 'completed');

      if (!tasks || tasks.length === 0) return;

      for (const task of tasks) {
        if (!task.scheduled_time) continue;
        // Respect alarm_enabled flag — skip if explicitly disabled
        if (task.alarm_enabled === false) continue;

        const [sh, sm] = task.scheduled_time.split(':').map(Number);
        const startTime = new Date(`${today}T${String(sh).padStart(2, '0')}:${String(sm).padStart(2, '0')}:00`);
        const duration = task.estimated_duration_minutes || 30;
        const endTime = new Date(startTime.getTime() + duration * 60 * 1000);

        const startKey = `start-${task.id}`;
        const endKey = `end-${task.id}`;

        // Schedule start alert (only if task not yet started)
        if (task.status === 'pending' && startTime > now && !firedRef.current.has(startKey)) {
          const delay = startTime.getTime() - now.getTime();
          const timer = setTimeout(async () => {
            firedRef.current.add(startKey);
            // Visual toast fallback (works without AudioContext)
            toast.warning(`⏰ Time to start: ${task.title}`, {
              description: 'Your scheduled task is starting now. Press Start to begin.',
              duration: 10000,
            });
            await supabase.from('notifications').insert({
              user_id: user.id,
              title: `⏰ Time to start: ${task.title}`,
              message: `Your task "${task.title}" is scheduled to start now. Press Start to begin.`,
              type: 'task_start',
              source_type: 'game_plan_tasks',
              source_id: task.id,
            });
          }, delay);
          timersRef.current.push(timer);
        }

        // Schedule end alert (alert when expected end time arrives)
        if (task.status !== 'completed' && endTime > now && !firedRef.current.has(endKey)) {
          const delay = endTime.getTime() - now.getTime();
          const timer = setTimeout(async () => {
            firedRef.current.add(endKey);
            // Visual toast fallback
            toast.warning(`⏰ Task due now: ${task.title}`, {
              description: 'This task was expected to finish by now. Mark it complete or review.',
              duration: 10000,
            });
            await supabase.from('notifications').insert({
              user_id: user.id,
              title: `⏰ Task due now: ${task.title}`,
              message: `Your task "${task.title}" was expected to finish by now. Mark it complete or review.`,
              type: 'task_due',
              source_type: 'game_plan_tasks',
              source_id: task.id,
            });
          }, delay);
          timersRef.current.push(timer);
        }
      }
    };

    scheduleAlerts();

    // Re-schedule when tasks change (new tasks added, status changes, etc.)
    const channel = supabase
      .channel(`task-time-alerts-${user.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'game_plan_tasks',
        filter: `user_id=eq.${user.id}`,
      }, () => {
        scheduleAlerts();
      })
      .subscribe();

    // Also re-check every 5 minutes in case of clock drift
    const interval = setInterval(scheduleAlerts, 5 * 60 * 1000);

    return () => {
      clearTimers();
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [user?.id]);
}
