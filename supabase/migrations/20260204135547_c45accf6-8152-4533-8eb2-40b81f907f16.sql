-- Table for admin-controlled OAuth email approvals
CREATE TABLE public.approved_oauth_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL DEFAULT 'google',
  approved_by UUID NOT NULL,
  approved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.approved_oauth_emails ENABLE ROW LEVEL SECURITY;

-- Only admins can manage approved OAuth emails
CREATE POLICY "Admins can manage approved OAuth emails"
ON public.approved_oauth_emails
FOR ALL
USING (has_role(auth.uid(), 'admin'));

-- Create index for faster lookups
CREATE INDEX idx_approved_oauth_emails_email ON public.approved_oauth_emails(email);
CREATE INDEX idx_approved_oauth_emails_active ON public.approved_oauth_emails(is_active) WHERE is_active = true;