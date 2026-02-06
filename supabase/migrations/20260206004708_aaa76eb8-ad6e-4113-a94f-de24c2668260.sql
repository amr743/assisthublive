-- Create credential_logs table for audit trail
CREATE TABLE IF NOT EXISTS public.credential_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  action_type text NOT NULL CHECK (action_type IN ('create', 'reset', 'revoke', 'reactivate')),
  performed_by uuid NOT NULL,
  target_email text NOT NULL,
  target_crm_name text,
  target_role text,
  details jsonb DEFAULT '{}',
  ip_address text,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS on credential_logs
ALTER TABLE public.credential_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for credential_logs
CREATE POLICY "Admins can view all credential logs"
ON public.credential_logs FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert credential logs"
ON public.credential_logs FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Register new credential management actions
INSERT INTO public.system_actions (action_code, action_name, category, description, requires_confirmation, is_dangerous, is_active)
VALUES 
  ('credentials.create', 'Create User Credentials', 'credentials_management', 'Create new user account with @assisthub.live credentials', false, false, true),
  ('credentials.reset_password', 'Reset User Password', 'credentials_management', 'Reset user password and generate new temporary credentials', false, false, true),
  ('credentials.revoke', 'Revoke User Access', 'credentials_management', 'Deactivate user account and revoke all access', true, true, true),
  ('credentials.reactivate', 'Reactivate User', 'credentials_management', 'Reactivate a previously deactivated user account', true, false, true),
  ('credentials.view_logs', 'View Credential Logs', 'credentials_management', 'View credential operation history and audit trail', false, false, true),
  ('credentials.bulk_create', 'Bulk Create Credentials', 'credentials_management', 'Create multiple user accounts at once from import', true, false, true)
ON CONFLICT (action_code) DO NOTHING;

-- Assign credential management permissions to admin role
INSERT INTO public.action_permissions (action_id, role, can_execute, scope_type)
SELECT sa.id, 'admin'::app_role, true, 'all'
FROM public.system_actions sa
WHERE sa.category = 'credentials_management'
ON CONFLICT DO NOTHING;

-- Create index for faster credential log queries
CREATE INDEX IF NOT EXISTS idx_credential_logs_performed_by ON public.credential_logs(performed_by);
CREATE INDEX IF NOT EXISTS idx_credential_logs_target_email ON public.credential_logs(target_email);
CREATE INDEX IF NOT EXISTS idx_credential_logs_created_at ON public.credential_logs(created_at DESC);