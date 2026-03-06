
-- Create KPI target settings table for admin-configurable monthly targets
CREATE TABLE public.kpi_target_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month date NOT NULL,
  iur_weight numeric DEFAULT 0.30,
  iur_target numeric DEFAULT 40,
  sop_weight numeric DEFAULT 0.35,
  sop_target numeric DEFAULT 100,
  class_weight numeric DEFAULT 0.20,
  class_target numeric DEFAULT 73,
  referral_weight numeric DEFAULT 0.15,
  referral_target numeric DEFAULT 100,
  quality_gateway numeric DEFAULT 85,
  created_by uuid NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(month)
);

ALTER TABLE public.kpi_target_settings ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read targets
CREATE POLICY "Authenticated users can read KPI targets"
  ON public.kpi_target_settings FOR SELECT
  TO authenticated USING (true);

-- Only admins can insert/update/delete
CREATE POLICY "Admins can manage KPI targets"
  ON public.kpi_target_settings FOR ALL
  TO authenticated USING (
    EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- Create DPR report history table for daily snapshots
CREATE TABLE public.dpr_report_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_date date NOT NULL DEFAULT CURRENT_DATE,
  report_data jsonb NOT NULL,
  agent_count integer DEFAULT 0,
  kpi_targets_used jsonb DEFAULT null,
  created_by uuid,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.dpr_report_history ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read history
CREATE POLICY "Authenticated users can read DPR history"
  ON public.dpr_report_history FOR SELECT
  TO authenticated USING (true);

-- Admin/TL+ can insert history
CREATE POLICY "Admins and TLs can insert DPR history"
  ON public.dpr_report_history FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.role_hierarchy rh ON ur.role = rh.role
      WHERE ur.user_id = auth.uid() AND rh.level <= 3
    )
  );
