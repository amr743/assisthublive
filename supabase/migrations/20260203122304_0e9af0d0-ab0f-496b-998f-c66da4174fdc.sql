-- Fix profiles RLS: Restrict access to hierarchy-based visibility only
-- Currently "Management can view all profiles" is too broad

-- Drop the overly permissive management policy
DROP POLICY IF EXISTS "Management can view all profiles" ON public.profiles;

-- Replace with hierarchy-based policy that uses get_hierarchy_members function
-- This limits visibility to users in the caller's management hierarchy only
CREATE POLICY "Users can view profiles in their hierarchy"
ON public.profiles
FOR SELECT
USING (user_id IN (SELECT get_hierarchy_members(auth.uid())));

-- Note: The existing policies remain:
-- 1. "Users can view their own profile" - SELECT - (auth.uid() = user_id)
-- 2. "Team leaders can view team profiles" - SELECT - team_id check
-- 3. "Require authentication for profiles access" - ALL RESTRICTIVE - (auth.uid() IS NOT NULL)
-- 4. "Users can insert their own profile" - INSERT
-- 5. "Users can update their own profile" - UPDATE

-- The new "Users can view profiles in their hierarchy" policy:
-- - Agents see only their own profile (get_hierarchy_members returns just their ID)
-- - Seniors/Coaches see their small team
-- - Team Leaders see their entire team
-- - OMs see their business unit
-- - BLMs/Admins see all (business requirement for org management)