-- Part 1: Create customer_interactions table
CREATE TABLE public.customer_interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  customer_id UUID REFERENCES public.customers(id) ON DELETE CASCADE,
  interaction_type TEXT NOT NULL CHECK (interaction_type IN ('call', 'remark', 'follow_up')),
  source_id UUID,
  customer_name TEXT NOT NULL,
  student_id TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create index for efficient queries
CREATE INDEX idx_customer_interactions_user_date ON public.customer_interactions(user_id, created_at DESC);

-- Enable RLS
ALTER TABLE public.customer_interactions ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view own interactions"
ON public.customer_interactions FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "Users can insert own interactions"
ON public.customer_interactions FOR INSERT
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Management can view team interactions"
ON public.customer_interactions FOR SELECT
USING (has_role_or_higher(auth.uid(), 3));

-- Part 2: Extend game_plan_tasks with time tracking
ALTER TABLE public.game_plan_tasks 
ADD COLUMN IF NOT EXISTS estimated_duration_minutes INTEGER DEFAULT 30,
ADD COLUMN IF NOT EXISTS actual_start_time TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS actual_end_time TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS is_overdue BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS rolled_from_date DATE,
ADD COLUMN IF NOT EXISTS original_plan_id UUID REFERENCES public.daily_game_plans(id);

-- Part 3: Extend daily_game_plans
ALTER TABLE public.daily_game_plans
ADD COLUMN IF NOT EXISTS target_user_crm_name TEXT,
ADD COLUMN IF NOT EXISTS ai_generated BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS ai_prompt_used TEXT;

-- Part 4: Extend announcements for thread system
ALTER TABLE public.announcements
ADD COLUMN IF NOT EXISTS thread_type TEXT DEFAULT 'manual' CHECK (thread_type IN ('manual', 'system_metrics', 'system_knowledge', 'system_plan')),
ADD COLUMN IF NOT EXISTS source_table TEXT,
ADD COLUMN IF NOT EXISTS source_id UUID,
ADD COLUMN IF NOT EXISTS team_id UUID REFERENCES public.teams(id),
ADD COLUMN IF NOT EXISTS business_unit_id UUID REFERENCES public.business_units(id),
ADD COLUMN IF NOT EXISTS is_system_generated BOOLEAN DEFAULT false;

-- Update announcements RLS to include team filtering
DROP POLICY IF EXISTS "Authenticated users can view active announcements" ON public.announcements;
CREATE POLICY "Users can view relevant announcements"
ON public.announcements FOR SELECT
USING (
  is_active = true AND (
    team_id IS NULL OR 
    team_id = get_user_team_id(auth.uid()) OR
    has_role_or_higher(auth.uid(), 2)
  )
);

-- Team leaders can create announcements for their team
CREATE POLICY "TL+ can create team announcements"
ON public.announcements FOR INSERT
WITH CHECK (
  has_role_or_higher(auth.uid(), 3) AND
  (team_id IS NULL OR team_id = get_user_team_id(auth.uid()) OR has_role(auth.uid(), 'admin'))
);

-- Part 5: Create task_productivity_metrics table
CREATE TABLE public.task_productivity_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  metric_date DATE NOT NULL,
  tasks_planned INTEGER DEFAULT 0,
  tasks_completed INTEGER DEFAULT 0,
  tasks_on_time INTEGER DEFAULT 0,
  tasks_overdue INTEGER DEFAULT 0,
  tasks_rolled_over INTEGER DEFAULT 0,
  total_estimated_minutes INTEGER DEFAULT 0,
  total_actual_minutes INTEGER DEFAULT 0,
  productivity_score NUMERIC(5,2),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE (user_id, metric_date)
);

ALTER TABLE public.task_productivity_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own productivity"
ON public.task_productivity_metrics FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "Users can view hierarchy productivity"
ON public.task_productivity_metrics FOR SELECT
USING (user_id IN (SELECT get_hierarchy_members(auth.uid())));

CREATE POLICY "System can insert productivity metrics"
ON public.task_productivity_metrics FOR INSERT
WITH CHECK (true);

CREATE POLICY "System can update productivity metrics"
ON public.task_productivity_metrics FOR UPDATE
USING (true);

-- Part 6: Create trigger to auto-log customer interactions from calls
CREATE OR REPLACE FUNCTION log_call_interaction()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  customer_record RECORD;
BEGIN
  IF NEW.customer_id IS NOT NULL AND NEW.status = 'in_progress' THEN
    SELECT name, student_id INTO customer_record
    FROM customers WHERE id = NEW.customer_id;
    
    IF FOUND THEN
      INSERT INTO customer_interactions (user_id, customer_id, interaction_type, source_id, customer_name, student_id)
      VALUES (NEW.agent_id, NEW.customer_id, 'call', NEW.id, customer_record.name, customer_record.student_id);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_call_started
AFTER INSERT ON public.calls
FOR EACH ROW
EXECUTE FUNCTION log_call_interaction();

-- Part 7: Create trigger to auto-log customer interactions from remarks
CREATE OR REPLACE FUNCTION log_remark_interaction()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  customer_record RECORD;
BEGIN
  SELECT name, student_id INTO customer_record
  FROM customers WHERE id = NEW.customer_id;
  
  IF FOUND THEN
    INSERT INTO customer_interactions (user_id, customer_id, interaction_type, source_id, customer_name, student_id)
    VALUES (NEW.agent_id, NEW.customer_id, 'remark', NEW.id, customer_record.name, customer_record.student_id);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_remark_added
AFTER INSERT ON public.customer_remarks
FOR EACH ROW
EXECUTE FUNCTION log_remark_interaction();

-- Part 8: Create trigger to auto-generate announcements when metrics are imported
CREATE OR REPLACE FUNCTION announce_metrics_import()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO announcements (
    title, 
    content, 
    category, 
    created_by, 
    thread_type, 
    source_table, 
    source_id, 
    is_system_generated
  )
  VALUES (
    'Metrics Dashboard Updated',
    'New ' || NEW.import_type || ' data imported: ' || NEW.file_name || ' (' || NEW.record_count || ' records)',
    'info',
    NEW.imported_by,
    'system_metrics',
    'metrics_import_history',
    NEW.id,
    true
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_metrics_imported
AFTER INSERT ON public.metrics_import_history
FOR EACH ROW
EXECUTE FUNCTION announce_metrics_import();

-- Part 9: Create trigger to auto-generate announcements when knowledge articles are published
CREATE OR REPLACE FUNCTION announce_knowledge_article()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.is_published = true AND (OLD IS NULL OR OLD.is_published = false) THEN
    INSERT INTO announcements (
      title, 
      content, 
      category, 
      created_by, 
      thread_type, 
      source_table, 
      source_id, 
      is_system_generated
    )
    VALUES (
      'New Knowledge Article: ' || NEW.title,
      'A new article has been published in ' || NEW.category || ': ' || LEFT(NEW.content, 200) || '...',
      'new',
      NEW.created_by,
      'system_knowledge',
      'knowledge_articles',
      NEW.id,
      true
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_knowledge_published
AFTER INSERT OR UPDATE ON public.knowledge_articles
FOR EACH ROW
EXECUTE FUNCTION announce_knowledge_article();

-- Part 10: Create trigger to auto-generate announcements when game plans are created
CREATE OR REPLACE FUNCTION announce_game_plan()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_name TEXT;
BEGIN
  SELECT name INTO target_name FROM profiles WHERE user_id = NEW.user_id;
  
  INSERT INTO announcements (
    title, 
    content, 
    category, 
    created_by, 
    thread_type, 
    source_table, 
    source_id, 
    is_system_generated
  )
  VALUES (
    'Daily Plan Set',
    'A new daily game plan has been set for ' || COALESCE(target_name, 'a team member') || ' on ' || NEW.plan_date,
    'info',
    NEW.created_by,
    'system_plan',
    'daily_game_plans',
    NEW.id,
    true
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_game_plan_created
AFTER INSERT ON public.daily_game_plans
FOR EACH ROW
EXECUTE FUNCTION announce_game_plan();