-- Create enums for audit and coaching status
CREATE TYPE audit_status AS ENUM ('draft', 'completed', 'submitted');
CREATE TYPE coaching_status AS ENUM ('pending', 'scheduled', 'completed');

-- Create call_audits table
CREATE TABLE public.call_audits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auditor_id UUID NOT NULL,
  agent_id UUID NOT NULL,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  call_id UUID REFERENCES public.calls(id) ON DELETE SET NULL,
  audio_url TEXT,
  transcript TEXT,
  ai_analysis JSONB,
  remark_screenshot_url TEXT,
  remark_audit_result JSONB,
  overall_score NUMERIC(5,2),
  status audit_status NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create quality_attributes table (master list of CARE framework items)
CREATE TABLE public.quality_attributes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL,
  attribute_name TEXT NOT NULL,
  description TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create audit_scorecard_items table (individual ratings per audit)
CREATE TABLE public.audit_scorecard_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audit_id UUID NOT NULL REFERENCES public.call_audits(id) ON DELETE CASCADE,
  attribute_id UUID NOT NULL REFERENCES public.quality_attributes(id) ON DELETE CASCADE,
  passed BOOLEAN,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(audit_id, attribute_id)
);

-- Create coaching_tickets table
CREATE TABLE public.coaching_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audit_id UUID REFERENCES public.call_audits(id) ON DELETE SET NULL,
  agent_id UUID NOT NULL,
  created_by UUID NOT NULL,
  coaching_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  coaching_minutes INTEGER,
  action_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  status coaching_status NOT NULL DEFAULT 'pending',
  scheduled_date DATE,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.call_audits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quality_attributes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_scorecard_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coaching_tickets ENABLE ROW LEVEL SECURITY;

-- RLS for call_audits
CREATE POLICY "Auditors can manage their own audits"
ON public.call_audits FOR ALL
USING (auditor_id = auth.uid());

CREATE POLICY "Management can view all audits"
ON public.call_audits FOR SELECT
USING (has_role_or_higher(auth.uid(), 2));

-- RLS for quality_attributes (read by all, write by admins)
CREATE POLICY "Authenticated users can view quality attributes"
ON public.quality_attributes FOR SELECT
USING (true);

CREATE POLICY "Admins can manage quality attributes"
ON public.quality_attributes FOR ALL
USING (has_role(auth.uid(), 'admin'));

-- RLS for audit_scorecard_items (follows audit ownership)
CREATE POLICY "Auditors can manage their scorecard items"
ON public.audit_scorecard_items FOR ALL
USING (
  audit_id IN (SELECT id FROM public.call_audits WHERE auditor_id = auth.uid())
);

CREATE POLICY "Management can view all scorecard items"
ON public.audit_scorecard_items FOR SELECT
USING (has_role_or_higher(auth.uid(), 2));

-- RLS for coaching_tickets
CREATE POLICY "Creators can manage their coaching tickets"
ON public.coaching_tickets FOR ALL
USING (created_by = auth.uid());

CREATE POLICY "Agents can view their received tickets"
ON public.coaching_tickets FOR SELECT
USING (agent_id = auth.uid());

CREATE POLICY "Management can view all tickets"
ON public.coaching_tickets FOR SELECT
USING (has_role_or_higher(auth.uid(), 2));

-- Create triggers for updated_at
CREATE TRIGGER update_call_audits_updated_at
BEFORE UPDATE ON public.call_audits
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_coaching_tickets_updated_at
BEFORE UPDATE ON public.coaching_tickets
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed CARE framework quality attributes
INSERT INTO public.quality_attributes (category, attribute_name, description, display_order) VALUES
-- Compassion
('compassion', 'Greeted customer warmly', 'Agent greeted the customer in a warm and friendly manner', 1),
('compassion', 'Used customer''s name appropriately', 'Agent addressed the customer by name during the call', 2),
('compassion', 'Showed understanding of situation', 'Agent demonstrated understanding of the customer''s situation', 3),
('compassion', 'Apologized sincerely when appropriate', 'Agent offered sincere apologies when the situation called for it', 4),
-- Accountability
('accountability', 'Took ownership of the issue', 'Agent took personal responsibility for resolving the issue', 5),
('accountability', 'Followed proper procedures', 'Agent followed established procedures and guidelines', 6),
('accountability', 'Provided accurate information', 'Agent gave accurate and correct information to the customer', 7),
('accountability', 'Documented interaction properly', 'Agent properly documented the call and actions taken', 8),
-- Resolution
('resolution', 'Identified customer''s actual needs', 'Agent correctly identified what the customer actually needed', 9),
('resolution', 'Offered appropriate solution', 'Agent provided a suitable solution to the customer''s issue', 10),
('resolution', 'Confirmed customer satisfaction', 'Agent checked if the customer was satisfied with the resolution', 11),
('resolution', 'Set proper expectations for next steps', 'Agent clearly communicated what would happen next', 12),
-- Empathy
('empathy', 'Listened actively without interrupting', 'Agent listened attentively and did not interrupt the customer', 13),
('empathy', 'Acknowledged customer''s feelings', 'Agent recognized and validated the customer''s emotions', 14),
('empathy', 'Used empathetic language', 'Agent used words and phrases that showed empathy', 15),
('empathy', 'Remained patient throughout the call', 'Agent maintained patience even in difficult situations', 16);

-- Create storage bucket for audit uploads
INSERT INTO storage.buckets (id, name, public) VALUES ('audit-uploads', 'audit-uploads', false);

-- Storage policies for audit-uploads bucket
CREATE POLICY "Authenticated users can upload audit files"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'audit-uploads' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can view audit files"
ON storage.objects FOR SELECT
USING (bucket_id = 'audit-uploads' AND auth.role() = 'authenticated');

CREATE POLICY "Users can delete their own audit files"
ON storage.objects FOR DELETE
USING (bucket_id = 'audit-uploads' AND auth.uid()::text = (storage.foldername(name))[1]);