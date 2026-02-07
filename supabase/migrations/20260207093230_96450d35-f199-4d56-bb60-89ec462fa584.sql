-- Allow Team Leaders to insert teams (for small team creation)
CREATE POLICY "Team leaders can create teams"
ON public.teams
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'team_leader'::app_role));

-- Allow Team Leaders to update teams they lead
CREATE POLICY "Team leaders can update their own teams"
ON public.teams
FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'team_leader'::app_role) 
  AND leader_id = auth.uid()
);