-- PERMANENT FIX: Remove deprecated admin_keys authentication system
-- The system now uses unified login via /auth with standard Supabase Auth
-- All admin users authenticate with their CRM name/email and password

-- Step 1: Drop the validate_admin_key function (no longer used)
DROP FUNCTION IF EXISTS public.validate_admin_key(text);

-- Step 2: Drop all RLS policies on admin_keys table
DROP POLICY IF EXISTS "Block all SELECT on admin_keys" ON public.admin_keys;
DROP POLICY IF EXISTS "Block all INSERT on admin_keys" ON public.admin_keys;
DROP POLICY IF EXISTS "Block all UPDATE on admin_keys" ON public.admin_keys;
DROP POLICY IF EXISTS "Block all DELETE on admin_keys" ON public.admin_keys;

-- Step 3: Drop the admin_keys table
DROP TABLE IF EXISTS public.admin_keys;

-- Note: This removes the legacy admin key authentication system.
-- All admin access is now controlled through:
-- 1. Standard Supabase Auth (email/password)
-- 2. Role-based access via user_roles table
-- 3. RLS policies that check roles via has_role() function