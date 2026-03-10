
-- Create referral_targets table for per-agent monthly referral targets
CREATE TABLE public.referral_targets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_id UUID NOT NULL,
  crm_name TEXT NOT NULL,
  month DATE NOT NULL,
  leads_target INTEGER NOT NULL DEFAULT 0,
  paid_target INTEGER NOT NULL DEFAULT 0,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (crm_name, month)
);

-- Enable RLS
ALTER TABLE public.referral_targets ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read
CREATE POLICY "Authenticated can read referral_targets"
ON public.referral_targets
FOR SELECT
TO authenticated
USING (true);

-- Managers and admins can insert/update/delete
CREATE POLICY "Managers can manage referral_targets"
ON public.referral_targets
FOR ALL
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR
  public.has_role(auth.uid(), 'business_line_manager') OR
  public.has_role(auth.uid(), 'team_leader') OR
  public.has_role(auth.uid(), 'operation_manager')
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR
  public.has_role(auth.uid(), 'business_line_manager') OR
  public.has_role(auth.uid(), 'team_leader') OR
  public.has_role(auth.uid(), 'operation_manager')
);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.referral_targets;
