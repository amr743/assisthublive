-- Migration: Fix import data analysis for metrics and leads
-- 1. Create dpr_reports_history to archive old metrics before daily updates
-- 2. Add student_level and cards_remaining columns to leads_database if missing
-- 3. Add expired flag to customers table for 0-cards-remaining students

-- ============================================================
-- 1. DPR Reports History Table (archive old performance numbers)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.dpr_reports_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  original_dpr_id uuid,
  agent_id uuid NOT NULL,
  agent_crm_name text,
  team_name text,
  report_date date NOT NULL,
  -- Class consumption
  total_leads integer DEFAULT 0,
  class_12_plus_pct numeric(5,2) DEFAULT 0,
  -- Referrals
  referral_leads_target integer DEFAULT 0,
  referral_leads_achieved integer DEFAULT 0,
  referral_paid_target integer DEFAULT 0,
  referral_paid_achieved integer DEFAULT 0,
  -- SOP
  sop_first_call_total integer DEFAULT 0,
  sop_first_call_pct numeric(5,2) DEFAULT 0,
  sop_absence_total integer DEFAULT 0,
  sop_absence_pct numeric(5,2) DEFAULT 0,
  sop_class_interruption_total integer DEFAULT 0,
  sop_class_interruption_pct numeric(5,2) DEFAULT 0,
  sop_total_score numeric(5,2) DEFAULT 0,
  sop_average_pct numeric(5,2) DEFAULT 0,
  -- Quality
  quality_score numeric(5,2) DEFAULT 0,
  total_audits integer DEFAULT 0,
  -- Metadata
  import_source text,
  import_batch_id uuid,
  archived_at timestamptz NOT NULL DEFAULT now(),
  original_imported_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_dpr_history_agent_date ON public.dpr_reports_history(agent_id, report_date);
CREATE INDEX IF NOT EXISTS idx_dpr_history_archived_at ON public.dpr_reports_history(archived_at);

ALTER TABLE public.dpr_reports_history ENABLE ROW LEVEL SECURITY;

-- RLS: Same access as dpr_reports
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'dpr_history_view_own' AND tablename = 'dpr_reports_history') THEN
    CREATE POLICY dpr_history_view_own ON public.dpr_reports_history
      FOR SELECT USING (agent_id = auth.uid());
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'dpr_history_view_management' AND tablename = 'dpr_reports_history') THEN
    CREATE POLICY dpr_history_view_management ON public.dpr_reports_history
      FOR SELECT USING (
        EXISTS (
          SELECT 1 FROM public.user_roles
          WHERE user_id = auth.uid()
            AND role IN ('admin', 'business_line_manager', 'operation_manager', 'team_leader', 'realtime_analyst', 'reporting_team', 'quality', 'lnd_management')
        )
      );
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'dpr_history_insert_importers' AND tablename = 'dpr_reports_history') THEN
    CREATE POLICY dpr_history_insert_importers ON public.dpr_reports_history
      FOR INSERT WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.user_roles
          WHERE user_id = auth.uid()
            AND role IN ('admin', 'realtime_analyst', 'reporting_team')
        )
      );
  END IF;
END$$;

-- ============================================================
-- 2. Add is_expired column to customers table
-- ============================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'is_expired') THEN
    ALTER TABLE public.customers ADD COLUMN is_expired boolean DEFAULT false;
  END IF;
END$$;

-- ============================================================
-- 3. Add cards_remaining to leads_database if not exists
-- ============================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'leads_database' AND column_name = 'cards_remaining') THEN
    ALTER TABLE public.leads_database ADD COLUMN cards_remaining numeric DEFAULT 0;
  END IF;
END$$;
