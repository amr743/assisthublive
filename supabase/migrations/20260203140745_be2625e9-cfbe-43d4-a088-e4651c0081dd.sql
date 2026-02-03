-- Fix tickets table RLS to restrict access to assigned personnel and management only
-- Drop existing broad-access policies
DROP POLICY IF EXISTS "Team leaders can view team tickets" ON public.tickets;
DROP POLICY IF EXISTS "Users can view tickets in their hierarchy or assigned" ON public.tickets;

-- Create tighter policies: only submitter, assigned personnel, or management can view
CREATE POLICY "Users can view own or assigned tickets"
ON public.tickets
FOR SELECT
TO authenticated
USING (
  submitted_by = auth.uid() 
  OR assigned_to = auth.uid()
);

-- Management (level 2+) retains full access via existing policy
-- "Management can view all tickets" already covers this

-- Update the update policy for agents to include assigned tickets
DROP POLICY IF EXISTS "Agents can update their own tickets" ON public.tickets;

CREATE POLICY "Users can update own or assigned tickets"
ON public.tickets
FOR UPDATE
TO authenticated
USING (
  submitted_by = auth.uid() 
  OR assigned_to = auth.uid()
);