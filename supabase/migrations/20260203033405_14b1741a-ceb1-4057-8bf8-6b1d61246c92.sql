-- Fix call_audits RLS: Restrict access to need-to-know basis only
-- Drop overly permissive policies
DROP POLICY IF EXISTS "Management can view all audits" ON public.call_audits;
DROP POLICY IF EXISTS "Users can view audits in their hierarchy" ON public.call_audits;

-- Create helper function to check if user is agent's direct team leader
CREATE OR REPLACE FUNCTION public.is_agent_team_leader(_agent_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM profiles p
    JOIN teams t ON p.team_id = t.id
    WHERE p.user_id = _agent_id
      AND t.leader_id = _user_id
  )
$$;

-- Policy 1: Agents can view their own audit results (they are the subject)
CREATE POLICY "Agents can view their own audit results"
ON public.call_audits
FOR SELECT
USING (agent_id = auth.uid());

-- Policy 2: Quality role can view all audits (audit oversight responsibility)
CREATE POLICY "Quality can view all audits"
ON public.call_audits
FOR SELECT
USING (has_role(auth.uid(), 'quality'::app_role));

-- Policy 3: Team leaders can view audits of their direct team members only
CREATE POLICY "Team leaders can view direct team audits"
ON public.call_audits
FOR SELECT
USING (
  has_role(auth.uid(), 'team_leader'::app_role) 
  AND is_agent_team_leader(agent_id, auth.uid())
);

-- Policy 4: Admin can view all audits (system administration)
CREATE POLICY "Admin can view all audits"
ON public.call_audits
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));