-- Migration: Enhanced user settings and password reset requests

-- 1. Expand user_settings table with new columns
ALTER TABLE public.user_settings
ADD COLUMN IF NOT EXISTS theme TEXT DEFAULT 'light',
ADD COLUMN IF NOT EXISTS date_format TEXT DEFAULT 'MM/DD/YYYY',
ADD COLUMN IF NOT EXISTS time_format TEXT DEFAULT '12h',
ADD COLUMN IF NOT EXISTS first_day_of_week TEXT DEFAULT 'sunday',
ADD COLUMN IF NOT EXISTS ai_language TEXT DEFAULT 'auto';

-- 2. Create password reset requests table
CREATE TABLE IF NOT EXISTS public.password_reset_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  requested_by UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'denied', 'expired')),
  reason TEXT,
  admin_notes TEXT,
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  denied_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ DEFAULT (now() + interval '7 days'),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Enable RLS on password_reset_requests
ALTER TABLE public.password_reset_requests ENABLE ROW LEVEL SECURITY;

-- 4. Restrictive policy requiring authentication
CREATE POLICY "Require authentication for password_reset_requests"
ON public.password_reset_requests
AS RESTRICTIVE FOR ALL TO public
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- 5. Users can view their own requests
CREATE POLICY "Users can view own requests"
ON public.password_reset_requests
FOR SELECT TO authenticated
USING (user_id = auth.uid() OR requested_by = auth.uid());

-- 6. Users can create requests for themselves
CREATE POLICY "Users can create own requests"
ON public.password_reset_requests
FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid() AND requested_by = auth.uid());

-- 7. Admins can manage all requests
CREATE POLICY "Admins can manage all requests"
ON public.password_reset_requests
FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- 8. Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_password_reset_requests_user_id ON public.password_reset_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_password_reset_requests_status ON public.password_reset_requests(status);