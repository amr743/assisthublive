import { useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { format, subDays } from 'date-fns';

export function useArchiveYesterdayPlan() {
  const archiveYesterdayPlan = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const yesterday = format(subDays(new Date(), 1), 'yyyy-MM-dd');

      const { data: yesterdayPlan } = await supabase
        .from('daily_game_plans')
        .select('id')
        .eq('user_id', user.id)
        .eq('plan_date', yesterday)
        .maybeSingle();

      if (!yesterdayPlan) return;

      const { data: existingArchive } = await supabase
        .from('daily_game_plan_history')
        .select('id')
        .eq('plan_id', yesterdayPlan.id)
        .eq('event_type', 'archive')
        .maybeSingle();

      if (existingArchive) return;

      const { data: tasks } = await supabase
        .from('game_plan_tasks')
        .select('*')
        .eq('plan_id', yesterdayPlan.id);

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
  }, [archiveYesterdayPlan]);
}
