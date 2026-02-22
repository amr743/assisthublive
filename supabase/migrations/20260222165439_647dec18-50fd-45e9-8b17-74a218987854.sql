
-- Create daily_game_plan_history table
CREATE TABLE public.daily_game_plan_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID REFERENCES public.daily_game_plans(id) ON DELETE CASCADE,
  task_id UUID,
  user_id UUID NOT NULL,
  event_type TEXT NOT NULL,
  before_state JSONB,
  after_state JSONB,
  changed_by UUID,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.daily_game_plan_history ENABLE ROW LEVEL SECURITY;

-- Restrictive baseline
CREATE POLICY "Require auth for plan history"
  ON public.daily_game_plan_history
  AS RESTRICTIVE
  FOR ALL
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- Users can view own history
CREATE POLICY "Users can view own plan history"
  ON public.daily_game_plan_history
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Management can view hierarchy history
CREATE POLICY "Management can view hierarchy plan history"
  ON public.daily_game_plan_history
  FOR SELECT
  TO authenticated
  USING (user_id IN (SELECT get_hierarchy_members(auth.uid())));

-- Admin can manage all
CREATE POLICY "Admin can manage all plan history"
  ON public.daily_game_plan_history
  FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Authenticated users can insert history entries
CREATE POLICY "Authenticated users can insert plan history"
  ON public.daily_game_plan_history
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.daily_game_plan_history;

-- Add indexes
CREATE INDEX idx_plan_history_plan_id ON public.daily_game_plan_history(plan_id);
CREATE INDEX idx_plan_history_user_id ON public.daily_game_plan_history(user_id);
CREATE INDEX idx_plan_history_changed_at ON public.daily_game_plan_history(changed_at DESC);
