
-- Allow admins to delete daily game plans
CREATE POLICY "Admin can delete daily_game_plans"
  ON public.daily_game_plans FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Allow management hierarchy to delete plans for their members
CREATE POLICY "Management can delete plans in hierarchy"
  ON public.daily_game_plans FOR DELETE
  USING (user_id IN (SELECT get_hierarchy_members(auth.uid())));

-- Allow users to delete their own tasks
CREATE POLICY "Users can delete their own tasks"
  ON public.game_plan_tasks FOR DELETE
  USING (auth.uid() = user_id);
