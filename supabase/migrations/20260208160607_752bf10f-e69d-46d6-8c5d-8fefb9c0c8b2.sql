
-- Allow team leaders to view profiles of members in their team
CREATE POLICY "TL can view team member profiles"
ON public.profiles FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'team_leader'::app_role)
  AND team_id = get_user_team_id(auth.uid())
);

-- Allow senior agents to view profiles of their small team members
CREATE POLICY "Seniors can view small team profiles"
ON public.profiles FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'senior_agent'::app_role)
  AND user_id IN (SELECT get_small_team_members(auth.uid()))
);

-- Allow coaches to view profiles of their small team members
CREATE POLICY "Coaches can view small team profiles"
ON public.profiles FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'coach'::app_role)
  AND user_id IN (SELECT get_small_team_members(auth.uid()))
);
