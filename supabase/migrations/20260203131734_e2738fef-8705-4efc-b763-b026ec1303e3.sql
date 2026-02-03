-- Fix the overly permissive profiles RLS policy
-- The current "Require authentication for profiles access" policy allows ANY authenticated user
-- to access ALL profiles. We need to make it more restrictive.

-- Drop the overly permissive policy
DROP POLICY IF EXISTS "Require authentication for profiles access" ON public.profiles;

-- Create a proper base SELECT policy that combines authentication with hierarchy check
-- Users can only see profiles within their hierarchy OR their own profile
CREATE POLICY "Users can only access profiles in their hierarchy"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid() 
    OR user_id IN (SELECT get_hierarchy_members(auth.uid()))
  );

-- Update INSERT policy to ensure only authenticated users insert their own profile
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Update the UPDATE policy to be explicit about authentication
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Drop redundant SELECT policies that are now covered by the hierarchy policy
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view profiles in their hierarchy" ON public.profiles;
DROP POLICY IF EXISTS "Team leaders can view team profiles" ON public.profiles;