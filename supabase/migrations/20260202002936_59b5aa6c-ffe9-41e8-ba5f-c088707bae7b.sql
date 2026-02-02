-- Add new columns to profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS crm_name text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS recovery_email text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS fiftyone_email text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS position text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS must_reset_password boolean DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS business_unit_id uuid;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS quality_supervisor_id uuid;

-- Create unique index on crm_name (allowing nulls)
CREATE UNIQUE INDEX IF NOT EXISTS profiles_crm_name_unique ON profiles(crm_name) WHERE crm_name IS NOT NULL;

-- Create business_units table
CREATE TABLE IF NOT EXISTS public.business_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  manager_id uuid,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS on business_units
ALTER TABLE public.business_units ENABLE ROW LEVEL SECURITY;

-- RLS policies for business_units
CREATE POLICY "Authenticated users can view business units" ON public.business_units
  FOR SELECT USING (true);

CREATE POLICY "Only admin and BLM can manage business units" ON public.business_units
  FOR ALL USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'business_line_manager'));

-- Create daily_game_plans table
CREATE TABLE IF NOT EXISTS public.daily_game_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  created_by uuid NOT NULL,
  plan_date date NOT NULL,
  plan_rules jsonb DEFAULT '{}',
  generated_tasks jsonb DEFAULT '[]',
  status text DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, plan_date)
);

-- Enable RLS on daily_game_plans
ALTER TABLE public.daily_game_plans ENABLE ROW LEVEL SECURITY;

-- RLS policies for daily_game_plans
CREATE POLICY "Users can view their own plans" ON public.daily_game_plans
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can view plans in their hierarchy" ON public.daily_game_plans
  FOR SELECT USING (user_id IN (SELECT get_hierarchy_members(auth.uid())));

CREATE POLICY "Management can create plans" ON public.daily_game_plans
  FOR INSERT WITH CHECK (has_role_or_higher(auth.uid(), 3));

CREATE POLICY "Management can update plans" ON public.daily_game_plans
  FOR UPDATE USING (has_role_or_higher(auth.uid(), 3));

-- Create game_plan_tasks table
CREATE TABLE IF NOT EXISTS public.game_plan_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid REFERENCES daily_game_plans(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  task_type text NOT NULL,
  title text NOT NULL,
  description text,
  customer_id uuid REFERENCES customers(id),
  pool_category text,
  priority integer DEFAULT 0,
  scheduled_time time,
  due_at timestamptz,
  status text DEFAULT 'pending',
  completed_at timestamptz,
  alarm_enabled boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS on game_plan_tasks
ALTER TABLE public.game_plan_tasks ENABLE ROW LEVEL SECURITY;

-- RLS policies for game_plan_tasks
CREATE POLICY "Users can view their own tasks" ON public.game_plan_tasks
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can view tasks in their hierarchy" ON public.game_plan_tasks
  FOR SELECT USING (user_id IN (SELECT get_hierarchy_members(auth.uid())));

CREATE POLICY "Users can update their own tasks" ON public.game_plan_tasks
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Management can manage all tasks in hierarchy" ON public.game_plan_tasks
  FOR ALL USING (user_id IN (SELECT get_hierarchy_members(auth.uid())));

-- Create admin_keys table for secure admin login
CREATE TABLE IF NOT EXISTS public.admin_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key_hash text NOT NULL,
  created_at timestamptz DEFAULT now(),
  last_used_at timestamptz,
  is_active boolean DEFAULT true
);

-- Enable RLS on admin_keys
ALTER TABLE public.admin_keys ENABLE ROW LEVEL SECURITY;

-- Only service role can access admin_keys (edge functions)
CREATE POLICY "No direct access to admin_keys" ON public.admin_keys
  FOR SELECT USING (false);

-- Insert default admin key (bcrypt hash of 'admin4')
INSERT INTO public.admin_keys (key_hash, is_active)
VALUES ('$2a$10$N9qo8uLOickgx2ZMRZoMye.IjmPq6qEgS1y4pQFh1bNg6aAqZsKRK', true)
ON CONFLICT DO NOTHING;

-- Create trigger for updated_at on daily_game_plans
CREATE TRIGGER update_daily_game_plans_updated_at
  BEFORE UPDATE ON public.daily_game_plans
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();