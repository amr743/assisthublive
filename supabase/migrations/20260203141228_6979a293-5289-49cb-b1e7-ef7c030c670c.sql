-- Add policy allowing agents to view sentiment analysis for their own calls
-- This enables self-improvement by viewing frustration moments, root causes, and recommendations

CREATE POLICY "Agents can view sentiment analysis for their own calls"
ON public.customer_sentiment_analysis
FOR SELECT
TO authenticated
USING (
  -- Agent can view if the call belongs to them
  call_id IN (
    SELECT id FROM public.calls WHERE agent_id = auth.uid()
  )
  -- Or if the agent_id field directly matches them
  OR agent_id = auth.uid()
);