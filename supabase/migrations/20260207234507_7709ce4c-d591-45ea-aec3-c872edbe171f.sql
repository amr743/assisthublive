
-- 1. Notifications table
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'system',
  source_type TEXT,
  source_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Restrictive base policy
CREATE POLICY "Require auth for notifications" ON public.notifications
  AS RESTRICTIVE FOR ALL USING (auth.uid() IS NOT NULL);

-- Users can view their own notifications
CREATE POLICY "Users can view own notifications" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);

-- Users can update (mark read) their own notifications
CREATE POLICY "Users can update own notifications" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id);

-- Authenticated users can insert notifications (for cross-user notification creation)
CREATE POLICY "Authenticated can insert notifications" ON public.notifications
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Admin can delete notifications
CREATE POLICY "Admin can delete notifications" ON public.notifications
  FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- 2. User action log table
CREATE TABLE public.user_action_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  action_type TEXT NOT NULL,
  action_detail TEXT NOT NULL,
  target_entity TEXT,
  target_id UUID,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.user_action_log ENABLE ROW LEVEL SECURITY;

-- Restrictive base policy
CREATE POLICY "Require auth for action logs" ON public.user_action_log
  AS RESTRICTIVE FOR ALL USING (auth.uid() IS NOT NULL);

-- Users can insert their own logs
CREATE POLICY "Users can insert own action logs" ON public.user_action_log
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Users can view their own logs
CREATE POLICY "Users can view own action logs" ON public.user_action_log
  FOR SELECT USING (auth.uid() = user_id);

-- Admin can view all logs
CREATE POLICY "Admin can view all action logs" ON public.user_action_log
  FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

-- Management can view hierarchy logs
CREATE POLICY "Management can view hierarchy logs" ON public.user_action_log
  FOR SELECT USING (user_id IN (SELECT get_hierarchy_members(auth.uid())));
