
CREATE POLICY "Team leaders can view team tickets"
ON public.tickets FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'team_leader'::app_role)
  AND submitted_by IN (
    SELECT get_team_member_ids(get_user_team_id(auth.uid()))
  )
);
