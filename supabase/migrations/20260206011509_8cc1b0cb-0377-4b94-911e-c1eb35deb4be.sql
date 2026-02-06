-- Migration: Add explicit authentication requirement for profiles table

-- Step 1: Add RESTRICTIVE policy requiring authentication
-- This provides defense-in-depth - even if other policies have bugs,
-- unauthenticated access is always blocked
CREATE POLICY "Require authentication for profiles access"
ON public.profiles
AS RESTRICTIVE
FOR ALL
TO public
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- Step 2: Update SELECT policies to target authenticated role
-- Drop existing policies that target public role
DROP POLICY IF EXISTS "Admin can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "BLM can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own full profile" ON public.profiles;

-- Recreate with proper authenticated role targeting
CREATE POLICY "Admin can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "BLM can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'business_line_manager'::app_role));

CREATE POLICY "Users can view own full profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (user_id = auth.uid());