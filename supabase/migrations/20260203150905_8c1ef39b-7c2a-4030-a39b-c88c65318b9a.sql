-- Fix agent_metrics RLS to prevent lateral peer access
-- Coaches and Seniors should only see their small team (direct reports), not all team members

-- Drop existing overly permissive policies
DROP POLICY IF EXISTS "Coaches can view small team metrics" ON public.agent_metrics;
DROP POLICY IF EXISTS "Seniors can view small team metrics" ON public.agent_metrics;

-- Recreate with proper small team restriction
-- Coaches can only view metrics for their direct small team members
CREATE POLICY "Coaches can view small team metrics" 
ON public.agent_metrics 
FOR SELECT 
USING (
  has_role(auth.uid(), 'coach'::app_role) 
  AND user_id IN (SELECT get_small_team_members(auth.uid()))
);

-- Seniors can only view metrics for their direct small team members
CREATE POLICY "Seniors can view small team metrics" 
ON public.agent_metrics 
FOR SELECT 
USING (
  has_role(auth.uid(), 'senior_agent'::app_role) 
  AND user_id IN (SELECT get_small_team_members(auth.uid()))
);