-- Create system_tabs table to store all available tabs
CREATE TABLE public.system_tabs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    icon TEXT NOT NULL,
    description TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create tab_permissions table to define role-based access
CREATE TABLE public.tab_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tab_id UUID REFERENCES public.system_tabs(id) ON DELETE CASCADE NOT NULL,
    role app_role NOT NULL,
    can_access BOOLEAN DEFAULT true,
    access_restrictions JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    UNIQUE(tab_id, role)
);

-- Enable RLS
ALTER TABLE public.system_tabs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tab_permissions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for system_tabs (readable by all authenticated users)
CREATE POLICY "System tabs are viewable by authenticated users"
ON public.system_tabs FOR SELECT TO authenticated
USING (true);

-- RLS Policies for tab_permissions (readable by all authenticated users)
CREATE POLICY "Tab permissions are viewable by authenticated users"
ON public.tab_permissions FOR SELECT TO authenticated
USING (true);

-- Only admins can modify system_tabs
CREATE POLICY "Only admins can insert system tabs"
ON public.system_tabs FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can update system tabs"
ON public.system_tabs FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can delete system tabs"
ON public.system_tabs FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Only admins can modify tab_permissions
CREATE POLICY "Only admins can insert tab permissions"
ON public.tab_permissions FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can update tab permissions"
ON public.tab_permissions FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can delete tab permissions"
ON public.tab_permissions FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Insert all 14 system tabs
INSERT INTO public.system_tabs (slug, name, icon, description, display_order) VALUES
('start-live-call', 'Start Live Call', 'PhoneCall', 'Initiate and manage live calls', 1),
('monitor', 'Monitor', 'Monitor', 'Real-time call monitoring dashboard', 2),
('metrics-dashboard', 'Metrics Dashboard', 'BarChart3', 'Performance metrics and analytics', 3),
('web-rater', 'Web Rater', 'Star', 'Call rating and evaluation system', 4),
('coaching-hub', 'Coaching Hub', 'Heart', 'Coaching sessions and feedback', 5),
('tickets', 'Tickets', 'Ticket', 'Support ticket management', 6),
('audit-history', 'Audit History', 'History', 'System audit logs and history', 7),
('customer-feedback', 'Customer Feedback', 'MessageSquare', 'Customer feedback and surveys', 8),
('knowledge-base', 'Knowledge Base', 'BookOpen', 'Documentation and resources', 9),
('51talk-assist', '51Talk Assist', 'Bot', 'AI-powered assistance tool', 10),
('role-overview', 'Role Overview', 'Users', 'User roles and permissions management', 11),
('planner', 'Planner', 'Calendar', 'Schedule and task planning', 12),
('system-settings', 'System Settings', 'Settings', 'System configuration and settings', 13),
('sharepoint-database', 'SharePoint Database', 'Database', 'Backend data and reports management', 14);

-- Insert tab permissions for all roles
-- Admin: Full access to all tabs
INSERT INTO public.tab_permissions (tab_id, role, can_access, access_restrictions)
SELECT id, 'admin'::app_role, true, '{}'::jsonb FROM public.system_tabs;

-- Business Line Manager: All tabs, but Role Overview has no credentials creation
INSERT INTO public.tab_permissions (tab_id, role, can_access, access_restrictions)
SELECT id, 'business_line_manager'::app_role, true, 
    CASE WHEN slug = 'role-overview' THEN '{"no_credentials_creation": true}'::jsonb ELSE '{}'::jsonb END
FROM public.system_tabs;

-- Operation Manager: Same as BLM
INSERT INTO public.tab_permissions (tab_id, role, can_access, access_restrictions)
SELECT id, 'operation_manager'::app_role, true, 
    CASE WHEN slug = 'role-overview' THEN '{"no_credentials_creation": true}'::jsonb ELSE '{}'::jsonb END
FROM public.system_tabs;

-- Team Leader: All tabs except Role Overview
INSERT INTO public.tab_permissions (tab_id, role, can_access, access_restrictions)
SELECT id, 'team_leader'::app_role, slug != 'role-overview', '{}'::jsonb
FROM public.system_tabs;

-- Agent: Basic operational tabs
INSERT INTO public.tab_permissions (tab_id, role, can_access, access_restrictions)
SELECT id, 'agent'::app_role, 
    slug IN ('start-live-call', 'monitor', 'coaching-hub', 'tickets', 'knowledge-base', '51talk-assist', 'planner'),
    '{}'::jsonb
FROM public.system_tabs;

-- Senior Agent: Same as Agent plus metrics and customer feedback
INSERT INTO public.tab_permissions (tab_id, role, can_access, access_restrictions)
SELECT id, 'senior_agent'::app_role, 
    slug IN ('start-live-call', 'monitor', 'metrics-dashboard', 'coaching-hub', 'tickets', 'customer-feedback', 'knowledge-base', '51talk-assist', 'planner'),
    '{}'::jsonb
FROM public.system_tabs;

-- Coach: All tabs except Role Overview and SharePoint
INSERT INTO public.tab_permissions (tab_id, role, can_access, access_restrictions)
SELECT id, 'coach'::app_role, 
    slug NOT IN ('role-overview', 'sharepoint-database'),
    '{}'::jsonb
FROM public.system_tabs;

-- Realtime Analyst: Monitor, Metrics, Audit focused
INSERT INTO public.tab_permissions (tab_id, role, can_access, access_restrictions)
SELECT id, 'realtime_analyst'::app_role, 
    slug IN ('monitor', 'metrics-dashboard', 'audit-history', 'knowledge-base', 'planner'),
    '{}'::jsonb
FROM public.system_tabs;

-- Reporting Team: Metrics and reporting focused
INSERT INTO public.tab_permissions (tab_id, role, can_access, access_restrictions)
SELECT id, 'reporting_team'::app_role, 
    slug IN ('metrics-dashboard', 'audit-history', 'customer-feedback', 'knowledge-base', 'planner', 'sharepoint-database'),
    '{"reports_only": true}'::jsonb
FROM public.system_tabs
WHERE slug = 'sharepoint-database';

-- Fix reporting team - insert all their tabs
DELETE FROM public.tab_permissions WHERE role = 'reporting_team';
INSERT INTO public.tab_permissions (tab_id, role, can_access, access_restrictions)
SELECT id, 'reporting_team'::app_role, 
    slug IN ('metrics-dashboard', 'audit-history', 'customer-feedback', 'knowledge-base', 'planner', 'sharepoint-database'),
    CASE WHEN slug = 'sharepoint-database' THEN '{"reports_only": true}'::jsonb ELSE '{}'::jsonb END
FROM public.system_tabs;

-- L&D Management: All tabs except Role Overview
INSERT INTO public.tab_permissions (tab_id, role, can_access, access_restrictions)
SELECT id, 'lnd_management'::app_role, slug != 'role-overview', '{}'::jsonb
FROM public.system_tabs;

-- Trainer: All tabs except Role Overview, SharePoint limited to knowledge base
INSERT INTO public.tab_permissions (tab_id, role, can_access, access_restrictions)
SELECT id, 'trainer'::app_role, slug != 'role-overview',
    CASE WHEN slug = 'sharepoint-database' THEN '{"knowledge_base_only": true}'::jsonb ELSE '{}'::jsonb END
FROM public.system_tabs;

-- Trainee: Learning focused tabs
INSERT INTO public.tab_permissions (tab_id, role, can_access, access_restrictions)
SELECT id, 'trainee'::app_role, 
    slug IN ('start-live-call', 'coaching-hub', 'knowledge-base', '51talk-assist', 'planner'),
    '{}'::jsonb
FROM public.system_tabs;

-- Quality: All tabs except Role Overview, SharePoint limited to quality guidelines
INSERT INTO public.tab_permissions (tab_id, role, can_access, access_restrictions)
SELECT id, 'quality'::app_role, slug != 'role-overview',
    CASE WHEN slug = 'sharepoint-database' THEN '{"quality_guidelines_only": true}'::jsonb ELSE '{}'::jsonb END
FROM public.system_tabs;

-- Create helper function to check tab access
CREATE OR REPLACE FUNCTION public.can_access_tab(_user_id uuid, _tab_slug text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tab_permissions tp
    JOIN public.system_tabs st ON tp.tab_id = st.id
    JOIN public.user_roles ur ON tp.role = ur.role
    WHERE ur.user_id = _user_id
      AND st.slug = _tab_slug
      AND tp.can_access = true
  )
$$;

-- Create function to get tab restrictions for a user
CREATE OR REPLACE FUNCTION public.get_tab_restrictions(_user_id uuid, _tab_slug text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(tp.access_restrictions, '{}'::jsonb)
  FROM public.tab_permissions tp
  JOIN public.system_tabs st ON tp.tab_id = st.id
  JOIN public.user_roles ur ON tp.role = ur.role
  WHERE ur.user_id = _user_id
    AND st.slug = _tab_slug
    AND tp.can_access = true
  LIMIT 1
$$;