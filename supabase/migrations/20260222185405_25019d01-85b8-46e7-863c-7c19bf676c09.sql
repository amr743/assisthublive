
-- Create task_comments table
CREATE TABLE public.task_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.game_plan_tasks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  comment_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for fast lookups by task
CREATE INDEX idx_task_comments_task_id ON public.task_comments(task_id);

-- Enable RLS
ALTER TABLE public.task_comments ENABLE ROW LEVEL SECURITY;

-- Baseline: require authentication
CREATE POLICY "Require authentication for task_comments"
  ON public.task_comments
  AS RESTRICTIVE
  FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- All authenticated users can view comments on tasks they can see (via hierarchy or own)
CREATE POLICY "Users can view comments on accessible tasks"
  ON public.task_comments
  FOR SELECT
  USING (
    task_id IN (
      SELECT gpt.id FROM public.game_plan_tasks gpt
      WHERE gpt.user_id = auth.uid()
         OR gpt.user_id IN (SELECT get_hierarchy_members(auth.uid()))
    )
  );

-- All authenticated users can insert comments (with user_id = auth.uid())
CREATE POLICY "Users can insert own comments"
  ON public.task_comments
  FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- Users can delete their own comments
CREATE POLICY "Users can delete own comments"
  ON public.task_comments
  FOR DELETE
  USING (user_id = auth.uid());

-- Admin can manage all comments
CREATE POLICY "Admin can manage all comments"
  ON public.task_comments
  FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));
