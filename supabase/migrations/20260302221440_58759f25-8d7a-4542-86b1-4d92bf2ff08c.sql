-- Fix customer update permissions so users can edit profiles they are allowed to access in hierarchy
DROP POLICY IF EXISTS "Agents can update their own customers" ON public.customers;

CREATE POLICY "Users can update accessible customers"
ON public.customers
FOR UPDATE
TO authenticated
USING (
  created_by IN (SELECT public.get_hierarchy_members(auth.uid()))
  OR public.has_role_or_higher(auth.uid(), 2)
)
WITH CHECK (
  created_by IN (SELECT public.get_hierarchy_members(auth.uid()))
  OR public.has_role_or_higher(auth.uid(), 2)
);