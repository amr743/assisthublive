-- Fix RLS policies to require authentication and prevent anonymous access

-- 1. Drop and recreate knowledge_articles SELECT policy to require authentication
DROP POLICY IF EXISTS "Authenticated users can view published articles" ON public.knowledge_articles;

CREATE POLICY "Authenticated users can view published articles"
ON public.knowledge_articles
FOR SELECT
TO authenticated
USING (is_published = true);

-- 2. Drop and recreate announcements SELECT policy to require authentication
DROP POLICY IF EXISTS "Authenticated users can view active announcements" ON public.announcements;

CREATE POLICY "Authenticated users can view active announcements"
ON public.announcements
FOR SELECT
TO authenticated
USING (is_active = true);

-- 3. Update tickets policies to explicitly target authenticated role
DROP POLICY IF EXISTS "Users can view tickets in their hierarchy or assigned" ON public.tickets;

CREATE POLICY "Users can view tickets in their hierarchy or assigned"
ON public.tickets
FOR SELECT
TO authenticated
USING (
  (submitted_by IN (SELECT get_hierarchy_members(auth.uid())))
  OR (assigned_to = auth.uid())
  OR (submitted_by = auth.uid())
);

-- 4. Update profiles policies to ensure no anonymous access
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;

CREATE POLICY "Users can view their own profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Management can view all profiles" ON public.profiles;

CREATE POLICY "Management can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (has_role_or_higher(auth.uid(), 2));

DROP POLICY IF EXISTS "Team leaders can view team profiles" ON public.profiles;

CREATE POLICY "Team leaders can view team profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'team_leader'::app_role) 
  AND team_id = get_user_team_id(auth.uid())
);

-- 5. Update customers policies to explicitly target authenticated role
DROP POLICY IF EXISTS "Agents can view customers they created" ON public.customers;

CREATE POLICY "Agents can view customers they created"
ON public.customers
FOR SELECT
TO authenticated
USING (created_by = auth.uid());

DROP POLICY IF EXISTS "Management can view all customers" ON public.customers;

CREATE POLICY "Management can view all customers"
ON public.customers
FOR SELECT
TO authenticated
USING (has_role_or_higher(auth.uid(), 2));

DROP POLICY IF EXISTS "Team leaders can view team customers" ON public.customers;

CREATE POLICY "Team leaders can view team customers"
ON public.customers
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'team_leader'::app_role) 
  AND (created_by IN (SELECT get_team_member_ids(get_user_team_id(auth.uid()))))
);

-- 6. Update user_roles to explicitly require authentication for reads
DROP POLICY IF EXISTS "Users can view their own role" ON public.user_roles;

CREATE POLICY "Users can view their own role"
ON public.user_roles
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- 7. Update quality_attributes to require authentication
DROP POLICY IF EXISTS "Authenticated users can view quality attributes" ON public.quality_attributes;

CREATE POLICY "Authenticated users can view quality attributes"
ON public.quality_attributes
FOR SELECT
TO authenticated
USING (true);

-- 8. Update teams to require authentication
DROP POLICY IF EXISTS "Authenticated users can view teams" ON public.teams;

CREATE POLICY "Authenticated users can view teams"
ON public.teams
FOR SELECT
TO authenticated
USING (true);

-- 9. Update business_units to require authentication
DROP POLICY IF EXISTS "Authenticated users can view business units" ON public.business_units;

CREATE POLICY "Authenticated users can view business units"
ON public.business_units
FOR SELECT
TO authenticated
USING (true);

-- 10. Update role_hierarchy to require authentication
DROP POLICY IF EXISTS "Authenticated users can view role hierarchy" ON public.role_hierarchy;

CREATE POLICY "Authenticated users can view role hierarchy"
ON public.role_hierarchy
FOR SELECT
TO authenticated
USING (true);

-- 11. Update sla_rules to require authentication
DROP POLICY IF EXISTS "Authenticated users can view SLA rules" ON public.sla_rules;

CREATE POLICY "Authenticated users can view SLA rules"
ON public.sla_rules
FOR SELECT
TO authenticated
USING (true);

-- 12. Update sop_rules to require authentication
DROP POLICY IF EXISTS "Authenticated users can view SOP rules" ON public.sop_rules;

CREATE POLICY "Authenticated users can view SOP rules"
ON public.sop_rules
FOR SELECT
TO authenticated
USING (true);

-- 13. Update system_tabs to require authentication
DROP POLICY IF EXISTS "System tabs are viewable by authenticated users" ON public.system_tabs;

CREATE POLICY "System tabs are viewable by authenticated users"
ON public.system_tabs
FOR SELECT
TO authenticated
USING (true);

-- 14. Update tab_permissions to require authentication
DROP POLICY IF EXISTS "Tab permissions are viewable by authenticated users" ON public.tab_permissions;

CREATE POLICY "Tab permissions are viewable by authenticated users"
ON public.tab_permissions
FOR SELECT
TO authenticated
USING (true);