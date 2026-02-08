
-- Team leaders can view feedback for agents in their team
CREATE POLICY "Team leaders can view team feedback"
ON public.customer_feedback FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'team_leader'::app_role) AND
  agent_id IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);

-- Team leaders can view sentiment analysis for agents in their team
CREATE POLICY "Team leaders can view team sentiment"
ON public.customer_sentiment_analysis FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'team_leader'::app_role) AND
  agent_id IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);
