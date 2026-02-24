-- Allow team leaders to view customers created by their team members
CREATE POLICY "TL can view team customers"
ON public.customers
FOR SELECT
USING (
  has_role(auth.uid(), 'team_leader'::app_role)
  AND created_by IN (
    SELECT get_team_member_ids(get_user_team_id(auth.uid()))
  )
);