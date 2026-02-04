-- =====================================================
-- COMPREHENSIVE SYSTEM ENHANCEMENT MIGRATION
-- =====================================================

-- Part 5: Ticket Remarks Table
CREATE TABLE IF NOT EXISTS public.ticket_remarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  remark_text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ticket_remarks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view remarks on tickets they can access" ON public.ticket_remarks
FOR SELECT USING (
  ticket_id IN (SELECT id FROM tickets WHERE submitted_by = auth.uid() OR assigned_to = auth.uid())
  OR has_role_or_higher(auth.uid(), 3)
);

CREATE POLICY "Authenticated users can add remarks" ON public.ticket_remarks
FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Part 9: Leads Database Table
CREATE TABLE IF NOT EXISTS public.leads_database (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id text UNIQUE NOT NULL,
  student_name text,
  cm_name text,
  team_name text,
  class_consumption_this_month numeric DEFAULT 0,
  class_consumption_total numeric DEFAULT 0,
  pool_category text,
  follow_up_status text,
  last_contact_date date,
  import_date date NOT NULL DEFAULT CURRENT_DATE,
  import_batch_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.leads_database ENABLE ROW LEVEL SECURITY;

-- All authenticated users can view leads database
CREATE POLICY "Authenticated users can view leads" ON public.leads_database
FOR SELECT USING (auth.uid() IS NOT NULL);

-- Only admin can manage leads database
CREATE POLICY "Admin can manage leads database" ON public.leads_database
FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Part 11: User Settings Table
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id uuid PRIMARY KEY,
  email_notifications boolean NOT NULL DEFAULT true,
  push_notifications boolean NOT NULL DEFAULT true,
  sound_alerts boolean NOT NULL DEFAULT false,
  two_factor_enabled boolean NOT NULL DEFAULT false,
  session_timeout_enabled boolean NOT NULL DEFAULT true,
  dark_mode boolean NOT NULL DEFAULT false,
  compact_view boolean NOT NULL DEFAULT false,
  language text NOT NULL DEFAULT 'en',
  timezone text NOT NULL DEFAULT 'UTC+8',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own settings" ON public.user_settings
FOR ALL USING (auth.uid() = user_id);

-- Part 7: Admin Audit Log Table
CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL,
  action_type text NOT NULL,
  target_type text NOT NULL,
  target_id uuid,
  target_details jsonb DEFAULT '{}',
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can view audit logs" ON public.admin_audit_log
FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admin can insert audit logs" ON public.admin_audit_log
FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Part 7: Add soft delete to tickets
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- Part 7: Add is_active to profiles for soft delete
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

-- Add class consumption to customers table for leads integration
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS class_consumption_pct numeric;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS pool_category text;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_leads_database_student_id ON public.leads_database(student_id);
CREATE INDEX IF NOT EXISTS idx_leads_database_cm_name ON public.leads_database(cm_name);
CREATE INDEX IF NOT EXISTS idx_leads_database_import_date ON public.leads_database(import_date);
CREATE INDEX IF NOT EXISTS idx_ticket_remarks_ticket_id ON public.ticket_remarks(ticket_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_admin_id ON public.admin_audit_log(admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_created_at ON public.admin_audit_log(created_at);

-- Function to log admin actions
CREATE OR REPLACE FUNCTION public.log_admin_action(
  _action_type text,
  _target_type text,
  _target_id uuid DEFAULT NULL,
  _target_details jsonb DEFAULT '{}'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _log_id uuid;
BEGIN
  INSERT INTO admin_audit_log (admin_id, action_type, target_type, target_id, target_details)
  VALUES (auth.uid(), _action_type, _target_type, _target_id, _target_details)
  RETURNING id INTO _log_id;
  
  RETURN _log_id;
END;
$$;