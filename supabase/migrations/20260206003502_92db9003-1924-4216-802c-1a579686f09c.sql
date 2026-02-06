-- =============================================
-- ACTION PERMISSION OPERATING SYSTEM
-- =============================================

-- Create action registry table
CREATE TABLE public.system_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action_code text UNIQUE NOT NULL,
  action_name text NOT NULL,
  category text NOT NULL,
  description text,
  requires_confirmation boolean DEFAULT false,
  is_dangerous boolean DEFAULT false,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Create action permissions table
CREATE TABLE public.action_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action_id uuid REFERENCES public.system_actions(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  can_execute boolean DEFAULT true,
  scope_type text DEFAULT 'all' CHECK (scope_type IN ('all', 'team', 'small_team', 'self', 'business_unit')),
  conditions jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  UNIQUE(action_id, role)
);

-- Enable RLS
ALTER TABLE public.system_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.action_permissions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for system_actions
CREATE POLICY "All authenticated users can view active actions"
  ON public.system_actions FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admins can manage system actions"
  ON public.system_actions FOR ALL
  USING (has_role(auth.uid(), 'admin'));

-- RLS Policies for action_permissions
CREATE POLICY "All authenticated users can view permissions"
  ON public.action_permissions FOR SELECT
  USING (true);

CREATE POLICY "Admins can manage action permissions"
  ON public.action_permissions FOR ALL
  USING (has_role(auth.uid(), 'admin'));

-- Function to check if user can perform action
CREATE OR REPLACE FUNCTION public.can_perform_action(
  _user_id uuid,
  _action_code text,
  _target_id uuid DEFAULT NULL
)
RETURNS TABLE(
  allowed boolean,
  scope_type text,
  reason text,
  requires_confirmation boolean,
  is_dangerous boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_role app_role;
  _permission RECORD;
  _action RECORD;
BEGIN
  -- Get user's role
  SELECT role INTO _user_role 
  FROM user_roles 
  WHERE user_id = _user_id;
  
  IF _user_role IS NULL THEN
    RETURN QUERY SELECT false, NULL::text, 'User has no role assigned'::text, false, false;
    RETURN;
  END IF;
  
  -- Check if action exists and is active
  SELECT sa.* INTO _action
  FROM system_actions sa
  WHERE sa.action_code = _action_code;
  
  IF _action IS NULL THEN
    RETURN QUERY SELECT false, NULL::text, 'Action not found'::text, false, false;
    RETURN;
  END IF;
  
  IF NOT _action.is_active THEN
    RETURN QUERY SELECT false, NULL::text, 'Action is disabled'::text, false, false;
    RETURN;
  END IF;
  
  -- Get permission for this role and action
  SELECT ap.* INTO _permission
  FROM action_permissions ap
  WHERE ap.action_id = _action.id
    AND ap.role = _user_role
    AND ap.can_execute = true;
  
  IF _permission IS NULL THEN
    RETURN QUERY SELECT false, NULL::text, 
      format('Role %s does not have permission for action %s', _user_role, _action_code)::text,
      false, false;
    RETURN;
  END IF;
  
  -- Return success with scope and action metadata
  RETURN QUERY SELECT 
    true, 
    _permission.scope_type, 
    'Permission granted'::text,
    _action.requires_confirmation,
    _action.is_dangerous;
END;
$$;

-- Function to get all permissions for a user (batch check)
CREATE OR REPLACE FUNCTION public.get_user_action_permissions(_user_id uuid)
RETURNS TABLE(
  action_code text,
  action_name text,
  category text,
  allowed boolean,
  scope_type text,
  requires_confirmation boolean,
  is_dangerous boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_role app_role;
BEGIN
  -- Get user's role
  SELECT role INTO _user_role 
  FROM user_roles 
  WHERE user_id = _user_id;
  
  IF _user_role IS NULL THEN
    RETURN;
  END IF;
  
  -- Return all action permissions for this role
  RETURN QUERY
  SELECT 
    sa.action_code,
    sa.action_name,
    sa.category,
    COALESCE(ap.can_execute, false) as allowed,
    ap.scope_type,
    sa.requires_confirmation,
    sa.is_dangerous
  FROM system_actions sa
  LEFT JOIN action_permissions ap ON sa.id = ap.action_id AND ap.role = _user_role
  WHERE sa.is_active = true
  ORDER BY sa.category, sa.action_code;
END;
$$;

-- =============================================
-- SEED DATA: System Actions
-- =============================================

-- User Management Actions
INSERT INTO public.system_actions (action_code, action_name, category, description, requires_confirmation, is_dangerous) VALUES
  ('user.create', 'Create User', 'user_management', 'Create a new user account', false, false),
  ('user.view', 'View User Profile', 'user_management', 'View user profile details', false, false),
  ('user.update_profile', 'Update User Profile', 'user_management', 'Update user profile information', false, false),
  ('user.update_role', 'Update User Role', 'user_management', 'Change user role assignment', true, false),
  ('user.deactivate', 'Deactivate User', 'user_management', 'Deactivate a user account', true, true),
  ('user.delete', 'Delete User', 'user_management', 'Permanently delete a user account', true, true),
  ('user.reset_password', 'Reset User Password', 'user_management', 'Reset password for a user', true, false);

-- Team Management Actions
INSERT INTO public.system_actions (action_code, action_name, category, description, requires_confirmation, is_dangerous) VALUES
  ('team.create', 'Create Team', 'team_management', 'Create a new team', false, false),
  ('team.view', 'View Team', 'team_management', 'View team details and members', false, false),
  ('team.add_member', 'Add Team Member', 'team_management', 'Add a user to a team', false, false),
  ('team.remove_member', 'Remove Team Member', 'team_management', 'Remove a user from a team', true, false),
  ('team.set_leader', 'Set Team Leader', 'team_management', 'Assign team leader role', true, false),
  ('team.delete', 'Delete Team', 'team_management', 'Delete a team', true, true);

-- Call & Audit Actions
INSERT INTO public.system_actions (action_code, action_name, category, description, requires_confirmation, is_dangerous) VALUES
  ('call.start', 'Start Call', 'call_management', 'Start a new call session', false, false),
  ('call.end', 'End Call', 'call_management', 'End an active call session', false, false),
  ('call.view', 'View Call Details', 'call_management', 'View call details and recording', false, false),
  ('call.transcribe', 'Transcribe Call', 'call_management', 'Generate call transcription', false, false),
  ('audit.create', 'Create Audit', 'audit_management', 'Create a new call audit', false, false),
  ('audit.submit', 'Submit Audit', 'audit_management', 'Submit audit for review', true, false),
  ('audit.view', 'View Audit', 'audit_management', 'View audit details', false, false);

-- Metrics Actions
INSERT INTO public.system_actions (action_code, action_name, category, description, requires_confirmation, is_dangerous) VALUES
  ('metrics.import', 'Import Metrics', 'metrics_management', 'Import metrics data from Excel', true, false),
  ('metrics.export', 'Export Metrics', 'metrics_management', 'Export metrics data', false, false),
  ('metrics.view_all', 'View All Metrics', 'metrics_management', 'View metrics for all users', false, false),
  ('metrics.view_team', 'View Team Metrics', 'metrics_management', 'View metrics for team members', false, false),
  ('metrics.view_own', 'View Own Metrics', 'metrics_management', 'View personal metrics', false, false);

-- Coaching Actions
INSERT INTO public.system_actions (action_code, action_name, category, description, requires_confirmation, is_dangerous) VALUES
  ('coaching.create_ticket', 'Create Coaching Ticket', 'coaching_management', 'Create a new coaching ticket', false, false),
  ('coaching.complete_ticket', 'Complete Coaching Ticket', 'coaching_management', 'Mark coaching as completed', true, false),
  ('coaching.view_all', 'View All Coaching', 'coaching_management', 'View all coaching tickets', false, false),
  ('coaching.view_team', 'View Team Coaching', 'coaching_management', 'View coaching tickets for team', false, false);

-- Knowledge Base Actions
INSERT INTO public.system_actions (action_code, action_name, category, description, requires_confirmation, is_dangerous) VALUES
  ('knowledge.create', 'Create Article', 'knowledge_base', 'Create a knowledge base article', false, false),
  ('knowledge.edit', 'Edit Article', 'knowledge_base', 'Edit a knowledge base article', false, false),
  ('knowledge.delete', 'Delete Article', 'knowledge_base', 'Delete a knowledge base article', true, true),
  ('knowledge.publish', 'Publish Article', 'knowledge_base', 'Publish an article', true, false);

-- System Actions
INSERT INTO public.system_actions (action_code, action_name, category, description, requires_confirmation, is_dangerous) VALUES
  ('system.view_logs', 'View System Logs', 'system_admin', 'View admin audit logs', false, false),
  ('system.manage_settings', 'Manage Settings', 'system_admin', 'Manage system settings', true, false),
  ('system.backup_data', 'Backup Data', 'system_admin', 'Create data backup', true, false),
  ('system.sync_data', 'Sync Data', 'system_admin', 'Synchronize data with external systems', true, false),
  ('system.view_backend', 'View Backend Stats', 'system_admin', 'View backend statistics and metrics', false, false);

-- Planner Actions
INSERT INTO public.system_actions (action_code, action_name, category, description, requires_confirmation, is_dangerous) VALUES
  ('planner.create_plan', 'Create Game Plan', 'planner', 'Create a daily game plan', false, false),
  ('planner.view_plan', 'View Game Plan', 'planner', 'View game plan details', false, false),
  ('planner.generate_ai', 'Generate AI Plan', 'planner', 'Generate plan using AI', false, false);

-- Customer Actions
INSERT INTO public.system_actions (action_code, action_name, category, description, requires_confirmation, is_dangerous) VALUES
  ('customer.create', 'Create Customer', 'customer_management', 'Create a new customer record', false, false),
  ('customer.view', 'View Customer', 'customer_management', 'View customer details', false, false),
  ('customer.update', 'Update Customer', 'customer_management', 'Update customer information', false, false),
  ('customer.add_remark', 'Add Remark', 'customer_management', 'Add a remark to customer', false, false);

-- Announcement Actions
INSERT INTO public.system_actions (action_code, action_name, category, description, requires_confirmation, is_dangerous) VALUES
  ('announcement.create', 'Create Announcement', 'announcements', 'Create a new announcement', false, false),
  ('announcement.edit', 'Edit Announcement', 'announcements', 'Edit an announcement', false, false),
  ('announcement.delete', 'Delete Announcement', 'announcements', 'Delete an announcement', true, false);

-- =============================================
-- SEED DATA: Action Permissions (Role-Action Mapping)
-- =============================================

-- Admin gets ALL permissions with 'all' scope
INSERT INTO public.action_permissions (action_id, role, can_execute, scope_type)
SELECT id, 'admin', true, 'all' FROM public.system_actions;

-- Business Line Manager permissions
INSERT INTO public.action_permissions (action_id, role, can_execute, scope_type)
SELECT id, 'business_line_manager', true, 'all' FROM public.system_actions 
WHERE action_code NOT IN ('user.create', 'user.delete', 'user.update_role', 'system.manage_settings', 'system.backup_data');

-- Operation Manager permissions
INSERT INTO public.action_permissions (action_id, role, can_execute, scope_type)
SELECT id, 'operation_manager', true, 'business_unit' FROM public.system_actions 
WHERE action_code IN (
  'user.view', 'user.update_profile',
  'team.view', 'team.add_member', 'team.remove_member',
  'call.view', 'audit.create', 'audit.submit', 'audit.view',
  'metrics.view_all', 'metrics.export',
  'coaching.create_ticket', 'coaching.view_all', 'coaching.view_team',
  'planner.create_plan', 'planner.view_plan', 'planner.generate_ai',
  'customer.view', 'announcement.create'
);

-- Team Leader permissions
INSERT INTO public.action_permissions (action_id, role, can_execute, scope_type)
SELECT id, 'team_leader', true, 'team' FROM public.system_actions 
WHERE action_code IN (
  'user.view', 'user.update_profile',
  'team.view', 'team.add_member', 'team.remove_member',
  'call.start', 'call.end', 'call.view', 'call.transcribe',
  'audit.create', 'audit.submit', 'audit.view',
  'metrics.view_team', 'metrics.export',
  'coaching.create_ticket', 'coaching.complete_ticket', 'coaching.view_team',
  'planner.create_plan', 'planner.view_plan', 'planner.generate_ai',
  'customer.create', 'customer.view', 'customer.update', 'customer.add_remark',
  'announcement.create'
);

-- Quality permissions
INSERT INTO public.action_permissions (action_id, role, can_execute, scope_type)
SELECT id, 'quality', true, 'all' FROM public.system_actions 
WHERE action_code IN (
  'user.view',
  'call.view', 'call.transcribe',
  'audit.create', 'audit.submit', 'audit.view',
  'metrics.view_all',
  'coaching.create_ticket', 'coaching.view_all',
  'knowledge.create', 'knowledge.edit', 'knowledge.publish'
);

-- L&D Management permissions
INSERT INTO public.action_permissions (action_id, role, can_execute, scope_type)
SELECT id, 'lnd_management', true, 'all' FROM public.system_actions 
WHERE action_code IN (
  'user.view',
  'coaching.view_all',
  'knowledge.create', 'knowledge.edit', 'knowledge.delete', 'knowledge.publish',
  'announcement.create', 'announcement.edit'
);

-- Real-time Analyst permissions
INSERT INTO public.action_permissions (action_id, role, can_execute, scope_type)
SELECT id, 'realtime_analyst', true, 'all' FROM public.system_actions 
WHERE action_code IN (
  'metrics.import', 'metrics.export', 'metrics.view_all',
  'system.sync_data', 'system.view_backend'
);

-- Reporting Team permissions
INSERT INTO public.action_permissions (action_id, role, can_execute, scope_type)
SELECT id, 'reporting_team', true, 'all' FROM public.system_actions 
WHERE action_code IN (
  'metrics.import', 'metrics.export', 'metrics.view_all',
  'planner.view_plan'
);

-- Coach permissions
INSERT INTO public.action_permissions (action_id, role, can_execute, scope_type)
SELECT id, 'coach', true, 'small_team' FROM public.system_actions 
WHERE action_code IN (
  'user.view',
  'call.start', 'call.end', 'call.view', 'call.transcribe',
  'audit.create', 'audit.view',
  'metrics.view_own',
  'coaching.create_ticket', 'coaching.complete_ticket',
  'planner.view_plan',
  'customer.create', 'customer.view', 'customer.update', 'customer.add_remark'
);

-- Senior Agent permissions
INSERT INTO public.action_permissions (action_id, role, can_execute, scope_type)
SELECT id, 'senior_agent', true, 'small_team' FROM public.system_actions 
WHERE action_code IN (
  'user.view',
  'call.start', 'call.end', 'call.view', 'call.transcribe',
  'metrics.view_own',
  'planner.view_plan',
  'customer.create', 'customer.view', 'customer.update', 'customer.add_remark'
);

-- Trainer permissions
INSERT INTO public.action_permissions (action_id, role, can_execute, scope_type)
SELECT id, 'trainer', true, 'small_team' FROM public.system_actions 
WHERE action_code IN (
  'user.view',
  'call.start', 'call.end', 'call.view', 'call.transcribe',
  'audit.create', 'audit.view',
  'metrics.view_own',
  'coaching.create_ticket', 'coaching.complete_ticket',
  'knowledge.create', 'knowledge.edit',
  'planner.view_plan',
  'customer.create', 'customer.view', 'customer.update', 'customer.add_remark',
  'announcement.create'
);

-- Agent permissions
INSERT INTO public.action_permissions (action_id, role, can_execute, scope_type)
SELECT id, 'agent', true, 'self' FROM public.system_actions 
WHERE action_code IN (
  'call.start', 'call.end', 'call.view', 'call.transcribe',
  'metrics.view_own',
  'planner.view_plan',
  'customer.create', 'customer.view', 'customer.update', 'customer.add_remark'
);

-- Trainee permissions (most restricted)
INSERT INTO public.action_permissions (action_id, role, can_execute, scope_type)
SELECT id, 'trainee', true, 'self' FROM public.system_actions 
WHERE action_code IN (
  'call.start', 'call.end', 'call.view',
  'metrics.view_own',
  'planner.view_plan',
  'customer.view'
);