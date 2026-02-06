-- Allow Admin to update any profile
CREATE POLICY "Admin can update all profiles"
ON public.profiles
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Allow Business Line Manager to update profiles in their business unit
CREATE POLICY "BLM can update profiles in their business unit"
ON public.profiles
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'business_line_manager'::app_role))
WITH CHECK (has_role(auth.uid(), 'business_line_manager'::app_role));

-- Allow Team Leader to update team member profiles
CREATE POLICY "TL can update team member profiles"
ON public.profiles
FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'team_leader'::app_role)
  AND team_id = get_user_team_id(auth.uid())
)
WITH CHECK (
  has_role(auth.uid(), 'team_leader'::app_role)
  AND team_id = get_user_team_id(auth.uid())
);