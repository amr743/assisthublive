CREATE POLICY "Admins can manage all slots"
ON public.iur_slots
FOR ALL
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'business_line_manager')
  OR public.has_role(auth.uid(), 'team_leader')
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'business_line_manager')
  OR public.has_role(auth.uid(), 'team_leader')
);