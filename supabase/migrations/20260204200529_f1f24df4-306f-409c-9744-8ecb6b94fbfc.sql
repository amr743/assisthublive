-- Create enum for import types
CREATE TYPE public.metrics_import_type AS ENUM ('class_consumption', 'sop', 'referrals');

-- Create metrics import history table
CREATE TABLE public.metrics_import_history (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    import_type metrics_import_type NOT NULL,
    import_date DATE NOT NULL DEFAULT CURRENT_DATE,
    imported_by UUID NOT NULL,
    record_count INTEGER NOT NULL DEFAULT 0,
    file_name TEXT NOT NULL,
    matched_count INTEGER DEFAULT 0,
    unmatched_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.metrics_import_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies for metrics_import_history
CREATE POLICY "Admins can manage all import history"
ON public.metrics_import_history
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "RTA can manage import history"
ON public.metrics_import_history
FOR ALL
USING (has_role(auth.uid(), 'realtime_analyst'::app_role));

CREATE POLICY "Reporting team can manage import history"
ON public.metrics_import_history
FOR ALL
USING (has_role(auth.uid(), 'reporting_team'::app_role));

CREATE POLICY "TL+ can view import history"
ON public.metrics_import_history
FOR SELECT
USING (has_role_or_higher(auth.uid(), 3));

-- Add import tracking columns to dpr_reports
ALTER TABLE public.dpr_reports
ADD COLUMN IF NOT EXISTS import_source metrics_import_type,
ADD COLUMN IF NOT EXISTS imported_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS import_batch_id UUID;