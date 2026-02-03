-- Fix: Protect sensitive employee data in profiles table
-- Issue: profiles_table_public_exposure

-- Step 1: Create a public view that excludes sensitive fields
CREATE VIEW public.profiles_public
WITH (security_invoker=on) AS
SELECT 
  id,
  user_id,
  name,
  crm_name,
  "position",
  avatar_url,
  team_id,
  business_unit_id,
  small_team_id,
  quality_supervisor_id,
  trainer_id,
  created_at,
  updated_at
FROM public.profiles;

-- Step 2: Drop the existing SELECT policy that exposes all fields to hierarchy
DROP POLICY IF EXISTS "Users can only access profiles in their hierarchy" ON public.profiles;

-- Step 3: Create restrictive policies for base table access

-- Users can view their own FULL profile (including sensitive fields)
CREATE POLICY "Users can view own full profile"
  ON public.profiles FOR SELECT
  USING (user_id = auth.uid());

-- Admin can view ALL profiles (needed for admin functions)
CREATE POLICY "Admin can view all profiles"
  ON public.profiles FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Business Line Manager can view all profiles (top-level management)
CREATE POLICY "BLM can view all profiles"
  ON public.profiles FOR SELECT
  USING (has_role(auth.uid(), 'business_line_manager'::app_role));

-- Step 4: Create a SECURITY DEFINER function for hierarchy lookups
CREATE OR REPLACE FUNCTION public.get_hierarchy_profiles(_user_id uuid)
RETURNS TABLE(
  id uuid,
  user_id uuid,
  name text,
  crm_name text,
  "position" text,
  avatar_url text,
  team_id uuid,
  business_unit_id uuid,
  small_team_id uuid,
  quality_supervisor_id uuid,
  trainer_id uuid,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    p.id,
    p.user_id,
    p.name,
    p.crm_name,
    p."position",
    p.avatar_url,
    p.team_id,
    p.business_unit_id,
    p.small_team_id,
    p.quality_supervisor_id,
    p.trainer_id,
    p.created_at,
    p.updated_at
  FROM profiles p
  WHERE p.user_id IN (SELECT get_hierarchy_members(_user_id))
$$;

GRANT EXECUTE ON FUNCTION public.get_hierarchy_profiles(uuid) TO authenticated;

-- Step 5: Function for authorized users to get team member emails (for notifications)
CREATE OR REPLACE FUNCTION public.get_team_member_email(_target_user_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _caller_role app_role;
  _target_team_id uuid;
  _caller_team_id uuid;
  _result_email text;
BEGIN
  SELECT role INTO _caller_role FROM user_roles WHERE user_id = auth.uid();
  
  IF _caller_role IN ('admin', 'business_line_manager') THEN
    SELECT email INTO _result_email FROM profiles WHERE user_id = _target_user_id;
    RETURN _result_email;
  END IF;
  
  IF _caller_role = 'team_leader' THEN
    SELECT team_id INTO _caller_team_id FROM profiles WHERE user_id = auth.uid();
    SELECT team_id INTO _target_team_id FROM profiles WHERE user_id = _target_user_id;
    
    IF _caller_team_id = _target_team_id THEN
      SELECT email INTO _result_email FROM profiles WHERE user_id = _target_user_id;
      RETURN _result_email;
    END IF;
  END IF;
  
  IF auth.uid() = _target_user_id THEN
    SELECT email INTO _result_email FROM profiles WHERE user_id = _target_user_id;
    RETURN _result_email;
  END IF;
  
  RETURN NULL;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_team_member_email(uuid) TO authenticated;