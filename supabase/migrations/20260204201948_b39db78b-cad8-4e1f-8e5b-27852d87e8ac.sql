-- Fix overly permissive RLS policies on task_productivity_metrics
DROP POLICY IF EXISTS "System can insert productivity metrics" ON public.task_productivity_metrics;
DROP POLICY IF EXISTS "System can update productivity metrics" ON public.task_productivity_metrics;

-- Only allow management to insert/update productivity metrics
CREATE POLICY "Management can insert productivity metrics"
ON public.task_productivity_metrics FOR INSERT
WITH CHECK (has_role_or_higher(auth.uid(), 3));

CREATE POLICY "Management can update productivity metrics"
ON public.task_productivity_metrics FOR UPDATE
USING (has_role_or_higher(auth.uid(), 3));