CREATE POLICY "Team leaders can update team tickets"
ON public.tickets
FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'team_leader'::app_role)
  AND submitted_by IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
)
WITH CHECK (
  has_role(auth.uid(), 'team_leader'::app_role)
  AND submitted_by IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);