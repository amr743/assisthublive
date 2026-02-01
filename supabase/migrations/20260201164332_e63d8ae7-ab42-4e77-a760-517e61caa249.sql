-- Drop existing policies first
DROP POLICY IF EXISTS "Team leaders and managers can view team profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Anyone authenticated can view teams" ON public.teams;
DROP POLICY IF EXISTS "Only managers can modify teams" ON public.teams;
DROP POLICY IF EXISTS "Managers can view all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Only managers can insert roles" ON public.user_roles;
DROP POLICY IF EXISTS "Only managers can update roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users can view their own role" ON public.user_roles;

-- Drop existing functions that depend on app_role (CASCADE to handle trigger)
DROP FUNCTION IF EXISTS public.has_role(_user_id uuid, _role app_role);
DROP FUNCTION IF EXISTS public.get_user_role(_user_id uuid);
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

-- Drop the default on the role column first
ALTER TABLE public.user_roles ALTER COLUMN role DROP DEFAULT;

-- Create new enum type with all 13 positions
CREATE TYPE public.app_role_new AS ENUM (
  'business_line_manager',
  'operation_manager', 
  'team_leader',
  'agent',
  'coach',
  'senior_agent',
  'admin',
  'realtime_analyst',
  'reporting_team',
  'lnd_management',
  'trainer',
  'trainee',
  'quality'
);

-- Migrate existing data in user_roles
ALTER TABLE public.user_roles 
  ALTER COLUMN role TYPE public.app_role_new 
  USING (
    CASE role::text
      WHEN 'manager' THEN 'operation_manager'::public.app_role_new
      WHEN 'team_leader' THEN 'team_leader'::public.app_role_new
      ELSE 'agent'::public.app_role_new
    END
  );

-- Drop old enum and rename new one
DROP TYPE public.app_role;
ALTER TYPE public.app_role_new RENAME TO app_role;

-- Set the new default
ALTER TABLE public.user_roles ALTER COLUMN role SET DEFAULT 'agent'::app_role;

-- Create role hierarchy table
CREATE TABLE public.role_hierarchy (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role app_role UNIQUE NOT NULL,
  reports_to app_role,
  level INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Insert hierarchy data
INSERT INTO public.role_hierarchy (role, reports_to, level) VALUES
  ('business_line_manager', NULL, 1),
  ('operation_manager', 'business_line_manager', 2),
  ('team_leader', 'operation_manager', 3),
  ('agent', 'team_leader', 4),
  ('coach', 'team_leader', 4),
  ('senior_agent', 'team_leader', 4),
  ('admin', 'business_line_manager', 2),
  ('realtime_analyst', 'business_line_manager', 2),
  ('reporting_team', 'business_line_manager', 2),
  ('lnd_management', 'business_line_manager', 2),
  ('trainer', 'lnd_management', 3),
  ('trainee', 'trainer', 4),
  ('quality', 'lnd_management', 3);

-- Enable RLS on role_hierarchy
ALTER TABLE public.role_hierarchy ENABLE ROW LEVEL SECURITY;

-- Role hierarchy is readable by all authenticated users
CREATE POLICY "Authenticated users can view role hierarchy"
ON public.role_hierarchy FOR SELECT
TO authenticated
USING (true);

-- Recreate has_role function with new enum
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Create get_user_role function
CREATE OR REPLACE FUNCTION public.get_user_role(_user_id uuid)
RETURNS app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.user_roles WHERE user_id = _user_id LIMIT 1
$$;

-- Create role_level function
CREATE OR REPLACE FUNCTION public.role_level(_role app_role)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT level FROM public.role_hierarchy WHERE role = _role
$$;

-- Create has_role_or_higher function for hierarchy checks
CREATE OR REPLACE FUNCTION public.has_role_or_higher(_user_id uuid, _min_level integer)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.role_hierarchy rh ON ur.role = rh.role
    WHERE ur.user_id = _user_id
      AND rh.level <= _min_level
  )
$$;

-- Recreate handle_new_user trigger function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, name, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)), NEW.email);
  
  -- Assign default 'agent' role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'agent');
  
  RETURN NEW;
END;
$$;

-- Recreate the trigger on auth.users
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- RLS Policies for profiles
CREATE POLICY "Users can view their own profile"
ON public.profiles FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Management can view all profiles"
ON public.profiles FOR SELECT
USING (has_role_or_higher(auth.uid(), 2));

CREATE POLICY "Team leaders can view team profiles"
ON public.profiles FOR SELECT
USING (
  has_role(auth.uid(), 'team_leader'::app_role) 
  AND team_id = (SELECT team_id FROM profiles WHERE user_id = auth.uid())
);

CREATE POLICY "Users can insert their own profile"
ON public.profiles FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile"
ON public.profiles FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- RLS Policies for teams
CREATE POLICY "Authenticated users can view teams"
ON public.teams FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admins and BLM can manage teams"
ON public.teams FOR ALL
USING (
  has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'business_line_manager'::app_role)
);

-- RLS Policies for user_roles
CREATE POLICY "Users can view their own role"
ON public.user_roles FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles"
ON public.user_roles FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage roles"
ON public.user_roles FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));