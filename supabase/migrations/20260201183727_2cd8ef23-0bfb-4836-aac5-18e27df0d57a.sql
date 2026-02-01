-- Create a security definer function to get user's team_id without hitting RLS
CREATE OR REPLACE FUNCTION public.get_user_team_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT team_id FROM profiles WHERE user_id = _user_id LIMIT 1;
$$;

-- Create a security definer function to get team member IDs without hitting RLS
CREATE OR REPLACE FUNCTION public.get_team_member_ids(_team_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT user_id FROM profiles WHERE team_id = _team_id;
$$;

-- Drop existing team leader policies that cause recursion
DROP POLICY IF EXISTS "Team leaders can view team profiles" ON public.profiles;
DROP POLICY IF EXISTS "Team leaders can view team customers" ON public.customers;
DROP POLICY IF EXISTS "Team leaders can view team calls" ON public.calls;
DROP POLICY IF EXISTS "Team leaders can view team remarks" ON public.customer_remarks;
DROP POLICY IF EXISTS "Team leaders can view team schedules" ON public.follow_up_schedules;
DROP POLICY IF EXISTS "Team leaders can view team tickets" ON public.tickets;

-- Recreate profiles team leader policy without recursion
CREATE POLICY "Team leaders can view team profiles" 
ON public.profiles 
FOR SELECT 
USING (
  has_role(auth.uid(), 'team_leader'::app_role) 
  AND team_id = get_user_team_id(auth.uid())
);

-- Recreate customers team leader policy without recursion
CREATE POLICY "Team leaders can view team customers" 
ON public.customers 
FOR SELECT 
USING (
  has_role(auth.uid(), 'team_leader'::app_role) 
  AND created_by IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);

-- Recreate calls team leader policy without recursion
CREATE POLICY "Team leaders can view team calls" 
ON public.calls 
FOR SELECT 
USING (
  has_role(auth.uid(), 'team_leader'::app_role) 
  AND agent_id IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);

-- Recreate customer_remarks team leader policy without recursion
CREATE POLICY "Team leaders can view team remarks" 
ON public.customer_remarks 
FOR SELECT 
USING (
  has_role(auth.uid(), 'team_leader'::app_role) 
  AND agent_id IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);

-- Recreate follow_up_schedules team leader policy without recursion
CREATE POLICY "Team leaders can view team schedules" 
ON public.follow_up_schedules 
FOR SELECT 
USING (
  has_role(auth.uid(), 'team_leader'::app_role) 
  AND agent_id IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);

-- Recreate tickets team leader policy without recursion
CREATE POLICY "Team leaders can view team tickets" 
ON public.tickets 
FOR SELECT 
USING (
  has_role(auth.uid(), 'team_leader'::app_role) 
  AND submitted_by IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);