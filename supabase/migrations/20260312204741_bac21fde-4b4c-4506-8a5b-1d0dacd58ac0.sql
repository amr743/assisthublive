-- Allow the coached agent (agent_id) to update their own coaching tickets
CREATE POLICY "Agents can update their own coaching tickets"
ON public.coaching_tickets
FOR UPDATE
TO authenticated
USING (agent_id = auth.uid())
WITH CHECK (agent_id = auth.uid());