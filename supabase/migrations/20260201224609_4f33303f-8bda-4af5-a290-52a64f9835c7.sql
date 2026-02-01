-- Add small_team_id and trainer_id to profiles for hierarchy
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS small_team_id uuid REFERENCES teams(id);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS trainer_id uuid;

-- Add ticket assignment fields
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS assigned_to uuid;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS assigned_by uuid;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS assigned_at timestamptz;

-- Add article_number to knowledge_articles
ALTER TABLE knowledge_articles ADD COLUMN IF NOT EXISTS article_number text;

-- Create customer_sentiment_analysis table
CREATE TABLE IF NOT EXISTS public.customer_sentiment_analysis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES customers(id),
  call_id uuid REFERENCES calls(id),
  agent_id uuid,
  frustration_moments jsonb DEFAULT '[]',
  root_causes jsonb DEFAULT '[]',
  recommendations jsonb DEFAULT '[]',
  severity_level text,
  analyzed_at timestamptz DEFAULT now(),
  analyzed_by uuid
);

-- Enable RLS on customer_sentiment_analysis
ALTER TABLE customer_sentiment_analysis ENABLE ROW LEVEL SECURITY;

-- RLS: Management can view sentiment analysis for their scope
CREATE POLICY "Management can view sentiment analysis"
ON customer_sentiment_analysis FOR SELECT
USING (has_role_or_higher(auth.uid(), 3));

-- RLS: Management can create sentiment analysis
CREATE POLICY "Management can create sentiment analysis"
ON customer_sentiment_analysis FOR INSERT
WITH CHECK (has_role_or_higher(auth.uid(), 3));

-- Create function to get small team members (for Senior/Coach)
CREATE OR REPLACE FUNCTION public.get_small_team_members(_user_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.user_id 
  FROM profiles p 
  WHERE p.small_team_id = (SELECT small_team_id FROM profiles WHERE user_id = _user_id)
    AND p.user_id != _user_id;
$$;

-- Create function to get trainees for a trainer
CREATE OR REPLACE FUNCTION public.get_trainer_trainees(_trainer_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT user_id FROM profiles WHERE trainer_id = _trainer_id;
$$;

-- Create comprehensive hierarchy members function
CREATE OR REPLACE FUNCTION public.get_hierarchy_members(_user_id uuid)
RETURNS SETOF uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _role app_role;
  _team_id uuid;
BEGIN
  -- Get user's role
  SELECT role INTO _role FROM user_roles WHERE user_id = _user_id LIMIT 1;
  
  -- Get user's team
  SELECT team_id INTO _team_id FROM profiles WHERE user_id = _user_id LIMIT 1;
  
  CASE _role
    WHEN 'agent', 'trainee' THEN
      -- Own data only
      RETURN QUERY SELECT _user_id;
      
    WHEN 'senior_agent', 'coach' THEN
      -- Own + small team
      RETURN QUERY 
        SELECT p.user_id FROM profiles p 
        WHERE p.small_team_id = (SELECT small_team_id FROM profiles WHERE user_id = _user_id);
      
    WHEN 'trainer' THEN
      -- Own trainees
      RETURN QUERY 
        SELECT p.user_id FROM profiles p WHERE p.trainer_id = _user_id
        UNION SELECT _user_id;
      
    WHEN 'team_leader' THEN
      -- Entire team
      RETURN QUERY 
        SELECT p.user_id FROM profiles p WHERE p.team_id = _team_id;
      
    WHEN 'quality' THEN
      -- Entire floor
      RETURN QUERY SELECT p.user_id FROM profiles p;
      
    WHEN 'operation_manager' THEN
      -- Business unit (TLs' teams)
      RETURN QUERY 
        SELECT p.user_id FROM profiles p 
        WHERE p.team_id IN (
          SELECT t.id FROM teams t 
          WHERE t.leader_id IN (
            SELECT pr.user_id FROM profiles pr WHERE pr.team_id = _team_id
          )
        );
      
    ELSE
      -- Admin/BLM see all
      RETURN QUERY SELECT p.user_id FROM profiles p;
  END CASE;
END;
$$;

-- Update RLS policies for coaching_tickets to use hierarchy
DROP POLICY IF EXISTS "Agents can view their received tickets" ON coaching_tickets;
CREATE POLICY "Users can view coaching tickets in their hierarchy"
ON coaching_tickets FOR SELECT
USING (
  agent_id IN (SELECT get_hierarchy_members(auth.uid()))
  OR created_by = auth.uid()
);

-- Update RLS policies for tickets to include assignment
DROP POLICY IF EXISTS "Agents can view their own tickets" ON tickets;
CREATE POLICY "Users can view tickets in their hierarchy or assigned"
ON tickets FOR SELECT
USING (
  submitted_by IN (SELECT get_hierarchy_members(auth.uid()))
  OR assigned_to = auth.uid()
  OR submitted_by = auth.uid()
);

-- Update call_audits RLS to use hierarchy
DROP POLICY IF EXISTS "Auditors can manage their own audits" ON call_audits;
CREATE POLICY "Users can view audits in their hierarchy"
ON call_audits FOR SELECT
USING (
  agent_id IN (SELECT get_hierarchy_members(auth.uid()))
  OR auditor_id = auth.uid()
);

CREATE POLICY "Auditors can manage their own audits"
ON call_audits FOR ALL
USING (auditor_id = auth.uid());