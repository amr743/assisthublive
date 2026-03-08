
-- Table for referral follow-up entries submitted by agents
CREATE TABLE public.referral_followup_bank (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_phone TEXT NOT NULL,
  customer_name TEXT,
  student_id TEXT,
  submitted_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  submitted_by_crm_name TEXT,
  follow_up_time TIMESTAMPTZ,
  follow_up_status TEXT,
  disposition TEXT DEFAULT 'pending',
  updated_by UUID REFERENCES auth.users(id),
  updated_by_crm_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Table for TL granting edit access to certain CRM names
CREATE TABLE public.referral_followup_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  granted_to_crm_name TEXT NOT NULL,
  granted_to_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  granted_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  team_id UUID REFERENCES teams(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(granted_to_crm_name, granted_by)
);

-- Enable RLS
ALTER TABLE public.referral_followup_bank ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_followup_access ENABLE ROW LEVEL SECURITY;

-- RLS for referral_followup_bank: all authenticated can view
CREATE POLICY "All authenticated users can view referral followup bank"
  ON public.referral_followup_bank FOR SELECT TO authenticated
  USING (true);

-- Anyone authenticated can insert their own entries
CREATE POLICY "Users can insert own referral followup entries"
  ON public.referral_followup_bank FOR INSERT TO authenticated
  WITH CHECK (submitted_by = auth.uid());

-- Users can update if they are the submitter OR have been granted access OR are TL+
CREATE POLICY "Authorized users can update referral followup entries"
  ON public.referral_followup_bank FOR UPDATE TO authenticated
  USING (
    submitted_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.referral_followup_access rfa
      JOIN public.profiles p ON LOWER(TRIM(p.crm_name)) = LOWER(TRIM(rfa.granted_to_crm_name))
      WHERE p.user_id = auth.uid()
    )
    OR has_role(auth.uid(), 'team_leader')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'business_line_manager')
    OR has_role(auth.uid(), 'admin')
  );

-- RLS for referral_followup_access: TL+ can manage
CREATE POLICY "TL+ can view access grants"
  ON public.referral_followup_access FOR SELECT TO authenticated
  USING (
    has_role(auth.uid(), 'team_leader')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'business_line_manager')
    OR has_role(auth.uid(), 'admin')
    OR granted_to_user_id = auth.uid()
  );

CREATE POLICY "TL+ can insert access grants"
  ON public.referral_followup_access FOR INSERT TO authenticated
  WITH CHECK (
    has_role(auth.uid(), 'team_leader')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'business_line_manager')
    OR has_role(auth.uid(), 'admin')
  );

CREATE POLICY "TL+ can delete access grants"
  ON public.referral_followup_access FOR DELETE TO authenticated
  USING (
    has_role(auth.uid(), 'team_leader')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'business_line_manager')
    OR has_role(auth.uid(), 'admin')
  );

-- Trigger for updated_at
CREATE TRIGGER update_referral_followup_bank_updated_at
  BEFORE UPDATE ON public.referral_followup_bank
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
