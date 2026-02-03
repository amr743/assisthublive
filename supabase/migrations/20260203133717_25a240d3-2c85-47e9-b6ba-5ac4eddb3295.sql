-- Part 1: Fix admin_keys RLS policies (make them RESTRICTIVE)
DROP POLICY IF EXISTS "No direct access to admin_keys" ON public.admin_keys;
DROP POLICY IF EXISTS "No direct insert to admin_keys" ON public.admin_keys;
DROP POLICY IF EXISTS "No direct update to admin_keys" ON public.admin_keys;
DROP POLICY IF EXISTS "No direct delete from admin_keys" ON public.admin_keys;

-- Create RESTRICTIVE policies that block ALL direct access
CREATE POLICY "Block all direct SELECT on admin_keys"
  ON public.admin_keys AS RESTRICTIVE
  FOR SELECT TO public USING (false);

CREATE POLICY "Block all direct INSERT on admin_keys"
  ON public.admin_keys AS RESTRICTIVE
  FOR INSERT TO authenticated WITH CHECK (false);

CREATE POLICY "Block all direct UPDATE on admin_keys"
  ON public.admin_keys AS RESTRICTIVE
  FOR UPDATE TO authenticated USING (false);

CREATE POLICY "Block all direct DELETE on admin_keys"
  ON public.admin_keys AS RESTRICTIVE
  FOR DELETE TO authenticated USING (false);

-- Part 2: Create password_reset_otp table for OTP verification
CREATE TABLE public.password_reset_otp (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  otp_hash TEXT NOT NULL,
  email_sent_to TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '15 minutes'),
  verified BOOLEAN NOT NULL DEFAULT false,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.password_reset_otp ENABLE ROW LEVEL SECURITY;

-- Create RESTRICTIVE policy - no direct access (only via edge functions with service role)
CREATE POLICY "Block all direct access to password_reset_otp"
  ON public.password_reset_otp AS RESTRICTIVE
  FOR ALL TO public USING (false);

-- Create index for performance
CREATE INDEX idx_password_reset_otp_user_id ON public.password_reset_otp(user_id);
CREATE INDEX idx_password_reset_otp_expires_at ON public.password_reset_otp(expires_at);

-- Add comment for documentation
COMMENT ON TABLE public.password_reset_otp IS 'Stores OTP codes for first-time password reset verification. Access only via edge functions.';