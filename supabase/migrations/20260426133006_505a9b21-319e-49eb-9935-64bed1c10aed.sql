
-- ============================================================
-- Recruitment OS migration
-- ============================================================

-- 1. Extend customers (a.k.a. Candidates) with recruitment fields
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS position_applied text,
  ADD COLUMN IF NOT EXISTS pipeline_stage text DEFAULT 'sourced',
  ADD COLUMN IF NOT EXISTS cv_url text,
  ADD COLUMN IF NOT EXISTS experience_years numeric,
  ADD COLUMN IF NOT EXISTS source text;

-- Validation trigger for pipeline_stage (avoid CHECK so we can evolve)
CREATE OR REPLACE FUNCTION public.validate_pipeline_stage()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.pipeline_stage IS NOT NULL AND NEW.pipeline_stage NOT IN
     ('sourced','screened','interviewed','offered','hired','rejected','on_hold') THEN
    RAISE EXCEPTION 'Invalid pipeline_stage: %', NEW.pipeline_stage;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_pipeline_stage ON public.customers;
CREATE TRIGGER trg_validate_pipeline_stage
BEFORE INSERT OR UPDATE OF pipeline_stage ON public.customers
FOR EACH ROW EXECUTE FUNCTION public.validate_pipeline_stage();

-- ============================================================
-- 2. Clients (B2B accounts)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  industry text,
  primary_contact_name text,
  primary_contact_email text,
  primary_contact_phone text,
  status text DEFAULT 'active',
  notes text,
  owner_id uuid,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Hierarchy can view clients"
  ON public.clients FOR SELECT
  USING (
    has_role(auth.uid(), 'admin')
    OR owner_id IN (SELECT public.get_hierarchy_members(auth.uid()))
    OR created_by IN (SELECT public.get_hierarchy_members(auth.uid()))
    OR auth.uid() = owner_id
    OR auth.uid() = created_by
  );

CREATE POLICY "TL+ can insert clients"
  ON public.clients FOR INSERT
  WITH CHECK (
    has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'team_leader')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'business_line_manager')
  );

CREATE POLICY "Owner or admin can update clients"
  ON public.clients FOR UPDATE
  USING (
    has_role(auth.uid(), 'admin')
    OR auth.uid() = owner_id
    OR auth.uid() = created_by
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'business_line_manager')
  );

CREATE POLICY "Admin or owner can delete clients"
  ON public.clients FOR DELETE
  USING (has_role(auth.uid(), 'admin') OR auth.uid() = created_by);

CREATE TRIGGER trg_clients_updated_at
BEFORE UPDATE ON public.clients
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- 3. Contracts (B2B)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid REFERENCES public.clients(id) ON DELETE CASCADE,
  title text NOT NULL,
  value numeric DEFAULT 0,
  currency text DEFAULT 'USD',
  start_date date,
  end_date date,
  status text DEFAULT 'draft',
  signed_pdf_url text,
  notes text,
  owner_id uuid,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Hierarchy can view contracts"
  ON public.contracts FOR SELECT
  USING (
    has_role(auth.uid(), 'admin')
    OR owner_id IN (SELECT public.get_hierarchy_members(auth.uid()))
    OR created_by IN (SELECT public.get_hierarchy_members(auth.uid()))
    OR auth.uid() = owner_id
    OR auth.uid() = created_by
  );

CREATE POLICY "TL+ can insert contracts"
  ON public.contracts FOR INSERT
  WITH CHECK (
    has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'team_leader')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'business_line_manager')
  );

CREATE POLICY "Owner or admin can update contracts"
  ON public.contracts FOR UPDATE
  USING (
    has_role(auth.uid(), 'admin')
    OR auth.uid() = owner_id
    OR auth.uid() = created_by
    OR has_role(auth.uid(), 'operation_manager')
  );

CREATE POLICY "Admin can delete contracts"
  ON public.contracts FOR DELETE
  USING (has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_contracts_updated_at
BEFORE UPDATE ON public.contracts
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- 4. Complaints (Operation-only)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.complaints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  raised_by uuid NOT NULL DEFAULT auth.uid(),
  against_user_id uuid,
  category text,
  description text NOT NULL,
  status text DEFAULT 'open',
  resolution text,
  resolved_by uuid,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Operation+admin can view complaints"
  ON public.complaints FOR SELECT
  USING (
    has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'business_line_manager')
    OR auth.uid() = raised_by
  );

CREATE POLICY "Anyone authenticated can raise complaint"
  ON public.complaints FOR INSERT
  WITH CHECK (auth.uid() = raised_by);

CREATE POLICY "Operation+admin can update complaints"
  ON public.complaints FOR UPDATE
  USING (
    has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'business_line_manager')
  );

CREATE POLICY "Admin can delete complaints"
  ON public.complaints FOR DELETE
  USING (has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_complaints_updated_at
BEFORE UPDATE ON public.complaints
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- 5. Payroll summaries (Operation/Admin + self read-only)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.payroll_summaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  period_month date NOT NULL,
  base numeric DEFAULT 0,
  commission numeric DEFAULT 0,
  deductions numeric DEFAULT 0,
  total numeric GENERATED ALWAYS AS (COALESCE(base,0) + COALESCE(commission,0) - COALESCE(deductions,0)) STORED,
  is_locked boolean DEFAULT false,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, period_month)
);

ALTER TABLE public.payroll_summaries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Self or operation+admin can view payroll"
  ON public.payroll_summaries FOR SELECT
  USING (
    auth.uid() = user_id
    OR has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'business_line_manager')
  );

CREATE POLICY "Operation+admin can insert payroll"
  ON public.payroll_summaries FOR INSERT
  WITH CHECK (
    has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'business_line_manager')
  );

CREATE POLICY "Operation+admin can update payroll"
  ON public.payroll_summaries FOR UPDATE
  USING (
    has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'business_line_manager')
  );

CREATE POLICY "Admin can delete payroll"
  ON public.payroll_summaries FOR DELETE
  USING (has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_payroll_updated_at
BEFORE UPDATE ON public.payroll_summaries
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- 6. Workflows + Runs
-- ============================================================
CREATE TABLE IF NOT EXISTS public.workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  scope text NOT NULL DEFAULT 'personal',  -- personal | team | org
  definition jsonb NOT NULL DEFAULT '{"nodes":[],"edges":[]}'::jsonb,
  is_published boolean DEFAULT false,
  version int DEFAULT 1,
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.workflows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner or hierarchy can view workflows"
  ON public.workflows FOR SELECT
  USING (
    has_role(auth.uid(), 'admin')
    OR auth.uid() = owner_id
    OR (is_published = true AND scope IN ('team','org')
        AND owner_id IN (SELECT public.get_hierarchy_members(auth.uid())))
    OR (scope = 'org' AND is_published = true)
  );

CREATE POLICY "Authenticated can create personal workflows"
  ON public.workflows FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Owner can update own workflows"
  ON public.workflows FOR UPDATE
  USING (auth.uid() = owner_id OR has_role(auth.uid(), 'admin'));

CREATE POLICY "Owner can delete own workflows"
  ON public.workflows FOR DELETE
  USING (auth.uid() = owner_id OR has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_workflows_updated_at
BEFORE UPDATE ON public.workflows
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.workflow_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id uuid REFERENCES public.workflows(id) ON DELETE CASCADE,
  triggered_by uuid DEFAULT auth.uid(),
  trigger_event text,
  status text DEFAULT 'pending',
  inputs jsonb DEFAULT '{}'::jsonb,
  outputs jsonb DEFAULT '{}'::jsonb,
  error text,
  started_at timestamptz DEFAULT now(),
  finished_at timestamptz
);

ALTER TABLE public.workflow_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner or admin can view workflow runs"
  ON public.workflow_runs FOR SELECT
  USING (
    has_role(auth.uid(), 'admin')
    OR auth.uid() = triggered_by
    OR workflow_id IN (SELECT id FROM public.workflows WHERE owner_id = auth.uid())
  );

CREATE POLICY "Authenticated can insert workflow runs"
  ON public.workflow_runs FOR INSERT
  WITH CHECK (auth.uid() = triggered_by);

-- ============================================================
-- 7. WhatsApp messages (per candidate)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.whatsapp_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid REFERENCES public.customers(id) ON DELETE CASCADE,
  direction text NOT NULL DEFAULT 'outbound', -- inbound | outbound
  body text NOT NULL,
  sender_id uuid DEFAULT auth.uid(),
  status text DEFAULT 'sent',
  sent_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Hierarchy can view whatsapp messages"
  ON public.whatsapp_messages FOR SELECT
  USING (
    has_role(auth.uid(), 'admin')
    OR sender_id IN (SELECT public.get_hierarchy_members(auth.uid()))
    OR auth.uid() = sender_id
    OR candidate_id IN (
      SELECT id FROM public.customers
      WHERE created_by IN (SELECT public.get_hierarchy_members(auth.uid()))
    )
  );

CREATE POLICY "Authenticated can send whatsapp messages"
  ON public.whatsapp_messages FOR INSERT
  WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Sender or admin can update whatsapp messages"
  ON public.whatsapp_messages FOR UPDATE
  USING (auth.uid() = sender_id OR has_role(auth.uid(), 'admin'));

-- ============================================================
-- 8. Storage buckets for contracts and CVs
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('contracts-pdfs', 'contracts-pdfs', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('candidate-cvs', 'candidate-cvs', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Hierarchy can read contracts pdfs"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'contracts-pdfs'
    AND (
      has_role(auth.uid(), 'admin')
      OR has_role(auth.uid(), 'team_leader')
      OR has_role(auth.uid(), 'operation_manager')
      OR has_role(auth.uid(), 'business_line_manager')
    )
  );

CREATE POLICY "TL+ can upload contracts pdfs"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'contracts-pdfs'
    AND (
      has_role(auth.uid(), 'admin')
      OR has_role(auth.uid(), 'team_leader')
      OR has_role(auth.uid(), 'operation_manager')
      OR has_role(auth.uid(), 'business_line_manager')
    )
  );

CREATE POLICY "Hierarchy can read candidate cvs"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'candidate-cvs'
    AND auth.uid() IS NOT NULL
  );

CREATE POLICY "Authenticated can upload candidate cvs"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'candidate-cvs'
    AND auth.uid() IS NOT NULL
  );
