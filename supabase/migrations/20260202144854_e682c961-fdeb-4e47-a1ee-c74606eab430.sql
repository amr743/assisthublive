-- Create enum for report types
CREATE TYPE public.report_type AS ENUM ('excel', 'powerpoint');

-- Create enum for data snapshot types
CREATE TYPE public.metrics_data_type AS ENUM ('referral', 'sop', 'class_consumption', 'quality');

-- Table for storing imported metrics data snapshots
CREATE TABLE public.metrics_snapshots (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    import_date DATE NOT NULL DEFAULT CURRENT_DATE,
    data_type metrics_data_type NOT NULL,
    agent_crm_name TEXT NOT NULL,
    team_name TEXT,
    raw_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    created_by UUID REFERENCES auth.users(id)
);

-- Create index for faster lookups
CREATE INDEX idx_metrics_snapshots_agent ON public.metrics_snapshots(agent_crm_name);
CREATE INDEX idx_metrics_snapshots_date ON public.metrics_snapshots(import_date);
CREATE INDEX idx_metrics_snapshots_type ON public.metrics_snapshots(data_type);

-- Enable RLS
ALTER TABLE public.metrics_snapshots ENABLE ROW LEVEL SECURITY;

-- RLS policies for metrics_snapshots
CREATE POLICY "Users can view metrics in their hierarchy"
ON public.metrics_snapshots FOR SELECT
USING (
    created_by IN (SELECT get_hierarchy_members(auth.uid()))
    OR has_role_or_higher(auth.uid(), 2)
);

CREATE POLICY "Management can insert metrics"
ON public.metrics_snapshots FOR INSERT
WITH CHECK (has_role_or_higher(auth.uid(), 3));

CREATE POLICY "Admin can manage all metrics"
ON public.metrics_snapshots FOR ALL
USING (has_role(auth.uid(), 'admin'));

-- Table for Daily Performance Review reports
CREATE TABLE public.dpr_reports (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    report_date DATE NOT NULL DEFAULT CURRENT_DATE,
    agent_id UUID NOT NULL,
    agent_crm_name TEXT,
    team_name TEXT,
    -- Class consumption metrics
    total_leads INTEGER DEFAULT 0,
    class_1_plus_pct NUMERIC(5,2) DEFAULT 0,
    class_8_plus_pct NUMERIC(5,2) DEFAULT 0,
    class_12_plus_pct NUMERIC(5,2) DEFAULT 0,
    -- Referral metrics
    referral_leads_target INTEGER DEFAULT 0,
    referral_leads_achieved INTEGER DEFAULT 0,
    referral_paid_target INTEGER DEFAULT 0,
    referral_paid_achieved INTEGER DEFAULT 0,
    -- SOP metrics
    sop_first_call_total INTEGER DEFAULT 0,
    sop_first_call_pct NUMERIC(5,2) DEFAULT 0,
    sop_absence_total INTEGER DEFAULT 0,
    sop_absence_pct NUMERIC(5,2) DEFAULT 0,
    sop_class_interruption_total INTEGER DEFAULT 0,
    sop_class_interruption_pct NUMERIC(5,2) DEFAULT 0,
    sop_total_score NUMERIC(5,2) DEFAULT 0,
    sop_average_pct NUMERIC(5,2) DEFAULT 0,
    -- Quality score
    quality_score NUMERIC(5,2) DEFAULT 0,
    total_audits INTEGER DEFAULT 0,
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create indexes
CREATE INDEX idx_dpr_reports_agent ON public.dpr_reports(agent_id);
CREATE INDEX idx_dpr_reports_date ON public.dpr_reports(report_date);
CREATE UNIQUE INDEX idx_dpr_reports_unique ON public.dpr_reports(report_date, agent_id);

-- Enable RLS
ALTER TABLE public.dpr_reports ENABLE ROW LEVEL SECURITY;

-- RLS policies for dpr_reports
CREATE POLICY "Users can view own DPR"
ON public.dpr_reports FOR SELECT
USING (agent_id = auth.uid());

CREATE POLICY "Users can view DPR in hierarchy"
ON public.dpr_reports FOR SELECT
USING (agent_id IN (SELECT get_hierarchy_members(auth.uid())));

CREATE POLICY "Management can view all DPR"
ON public.dpr_reports FOR SELECT
USING (has_role_or_higher(auth.uid(), 2));

CREATE POLICY "Management can manage DPR"
ON public.dpr_reports FOR ALL
USING (has_role_or_higher(auth.uid(), 3));

-- Trigger for updated_at
CREATE TRIGGER update_dpr_reports_updated_at
BEFORE UPDATE ON public.dpr_reports
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Table for AI-generated reports
CREATE TABLE public.ai_generated_reports (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    report_type report_type NOT NULL,
    report_title TEXT NOT NULL,
    report_period_start DATE,
    report_period_end DATE,
    generated_by UUID NOT NULL,
    content_json JSONB DEFAULT '{}'::jsonb,
    file_url TEXT,
    analysis_type TEXT, -- 'swot', 'pdca', 'dmaic', 'root_cause'
    status TEXT DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Index for AI reports
CREATE INDEX idx_ai_reports_generator ON public.ai_generated_reports(generated_by);
CREATE INDEX idx_ai_reports_type ON public.ai_generated_reports(report_type);

-- Enable RLS
ALTER TABLE public.ai_generated_reports ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view reports they generated"
ON public.ai_generated_reports FOR SELECT
USING (generated_by = auth.uid());

CREATE POLICY "Management can view all reports"
ON public.ai_generated_reports FOR SELECT
USING (has_role_or_higher(auth.uid(), 3));

CREATE POLICY "TL+ can create reports"
ON public.ai_generated_reports FOR INSERT
WITH CHECK (has_role_or_higher(auth.uid(), 3));

-- Update ticket_type to add department_consultation
ALTER TYPE ticket_priority ADD VALUE IF NOT EXISTS 'critical';

-- Create storage bucket for ticket screenshots
INSERT INTO storage.buckets (id, name, public)
VALUES ('ticket-screenshots', 'ticket-screenshots', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for ticket screenshots
CREATE POLICY "Users can upload ticket screenshots"
ON storage.objects FOR INSERT
WITH CHECK (
    bucket_id = 'ticket-screenshots' 
    AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can view their ticket screenshots"
ON storage.objects FOR SELECT
USING (
    bucket_id = 'ticket-screenshots'
    AND (
        auth.uid()::text = (storage.foldername(name))[1]
        OR has_role_or_higher(auth.uid(), 3)
    )
);