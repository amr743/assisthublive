-- History table for plan/task lifecycle auditing
CREATE TABLE IF NOT EXISTS public.daily_game_plan_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid,
  task_id uuid,
  user_id uuid NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('create', 'update', 'delete', 'status_change')),
  before_state jsonb,
  after_state jsonb,
  changed_by uuid,
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_daily_game_plan_history_plan_id ON public.daily_game_plan_history(plan_id);
CREATE INDEX IF NOT EXISTS idx_daily_game_plan_history_user_id ON public.daily_game_plan_history(user_id);
CREATE INDEX IF NOT EXISTS idx_daily_game_plan_history_changed_at ON public.daily_game_plan_history(changed_at);

ALTER TABLE public.daily_game_plan_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own plan history"
ON public.daily_game_plan_history
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can view hierarchy plan history"
ON public.daily_game_plan_history
FOR SELECT
TO authenticated
USING (user_id IN (SELECT get_hierarchy_members(auth.uid())));

CREATE POLICY "Users can insert own plan history"
ON public.daily_game_plan_history
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Management can insert hierarchy plan history"
ON public.daily_game_plan_history
FOR INSERT
TO authenticated
WITH CHECK (user_id IN (SELECT get_hierarchy_members(auth.uid())));

GRANT SELECT, INSERT ON public.daily_game_plan_history TO authenticated;

-- Optional session context setter for actor attribution
CREATE OR REPLACE FUNCTION public.set_history_actor(actor_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM set_config('app.history_actor_id', actor_id::text, true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_history_actor(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_history_actor(uuid) TO service_role;

-- Trigger-based task history capture for complete task mutation coverage
CREATE OR REPLACE FUNCTION public.capture_game_plan_task_history()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  resolved_actor uuid;
  resolved_event text;
BEGIN
  resolved_actor := COALESCE(
    NULLIF(current_setting('app.history_actor_id', true), '')::uuid,
    auth.uid()
  );

  IF TG_OP = 'INSERT' THEN
    resolved_event := 'create';

    INSERT INTO public.daily_game_plan_history (
      plan_id,
      task_id,
      user_id,
      event_type,
      before_state,
      after_state,
      changed_by
    ) VALUES (
      NEW.plan_id,
      NEW.id,
      NEW.user_id,
      resolved_event,
      NULL,
      to_jsonb(NEW),
      resolved_actor
    );

    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    resolved_event := CASE
      WHEN COALESCE(OLD.status, '') IS DISTINCT FROM COALESCE(NEW.status, '') THEN 'status_change'
      ELSE 'update'
    END;

    INSERT INTO public.daily_game_plan_history (
      plan_id,
      task_id,
      user_id,
      event_type,
      before_state,
      after_state,
      changed_by
    ) VALUES (
      NEW.plan_id,
      NEW.id,
      NEW.user_id,
      resolved_event,
      to_jsonb(OLD),
      to_jsonb(NEW),
      resolved_actor
    );

    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    resolved_event := 'delete';

    INSERT INTO public.daily_game_plan_history (
      plan_id,
      task_id,
      user_id,
      event_type,
      before_state,
      after_state,
      changed_by
    ) VALUES (
      OLD.plan_id,
      OLD.id,
      OLD.user_id,
      resolved_event,
      to_jsonb(OLD),
      NULL,
      resolved_actor
    );

    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS game_plan_tasks_history_trigger ON public.game_plan_tasks;
CREATE TRIGGER game_plan_tasks_history_trigger
AFTER INSERT OR UPDATE OR DELETE ON public.game_plan_tasks
FOR EACH ROW
EXECUTE FUNCTION public.capture_game_plan_task_history();

ALTER PUBLICATION supabase_realtime ADD TABLE public.daily_game_plan_history;
