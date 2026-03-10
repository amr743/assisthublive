-- Allow managers (TL+) to insert into referral_followup_bank on behalf of any user
CREATE POLICY "Managers can insert referral followup for team"
ON public.referral_followup_bank
FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'team_leader'::app_role) OR
  has_role(auth.uid(), 'operation_manager'::app_role) OR
  has_role(auth.uid(), 'business_line_manager'::app_role) OR
  has_role(auth.uid(), 'admin'::app_role)
);