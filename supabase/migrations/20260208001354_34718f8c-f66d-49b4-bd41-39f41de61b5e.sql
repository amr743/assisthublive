
-- Phase 4: Add columns to call_audits + create voice_behavior_analysis table

-- 1. Add new columns to call_audits for pipeline support
ALTER TABLE public.call_audits ADD COLUMN IF NOT EXISTS scorecard_data JSONB DEFAULT '{}';
ALTER TABLE public.call_audits ADD COLUMN IF NOT EXISTS coaching_data JSONB DEFAULT '{}';
ALTER TABLE public.call_audits ADD COLUMN IF NOT EXISTS pipeline_status TEXT DEFAULT 'manual';
ALTER TABLE public.call_audits ADD COLUMN IF NOT EXISTS student_id TEXT;

-- 2. Create voice_behavior_analysis table
CREATE TABLE public.voice_behavior_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  call_audit_id UUID REFERENCES call_audits(id),
  agent_id UUID NOT NULL,
  customer_id UUID,
  customer_name TEXT,
  student_id TEXT,
  agent_crm_name TEXT,
  call_type TEXT,
  customer_tone_trajectory JSONB DEFAULT '[]',
  customer_behavior_type TEXT,
  customer_emotion_summary TEXT,
  agent_warmth_score INTEGER,
  agent_patience_score INTEGER,
  agent_professionalism_score INTEGER,
  agent_proactiveness_score INTEGER,
  agent_attitude_summary TEXT,
  service_satisfaction_score INTEGER,
  platform_satisfaction_score INTEGER,
  overall_experience_score INTEGER,
  verbatim_feedback JSONB DEFAULT '[]',
  risk_classification TEXT DEFAULT 'low',
  churn_risk TEXT DEFAULT 'low',
  ai_report_summary TEXT,
  ai_recommendations JSONB DEFAULT '[]',
  analyzed_at TIMESTAMPTZ DEFAULT now(),
  analyzed_by UUID
);

ALTER TABLE public.voice_behavior_analysis ENABLE ROW LEVEL SECURITY;

-- Restrictive base policy
CREATE POLICY "Require auth for voice_behavior_analysis" ON public.voice_behavior_analysis
  AS RESTRICTIVE FOR ALL USING (auth.uid() IS NOT NULL);

-- Users can view analyses for their own calls (as agent)
CREATE POLICY "Agents can view own voice analysis" ON public.voice_behavior_analysis
  FOR SELECT USING (agent_id = auth.uid());

-- Management can view hierarchy analyses
CREATE POLICY "Management view hierarchy voice analysis" ON public.voice_behavior_analysis
  FOR SELECT USING (agent_id IN (SELECT get_hierarchy_members(auth.uid())));

-- Authenticated users can insert (for pipeline)
CREATE POLICY "Authenticated can insert voice analysis" ON public.voice_behavior_analysis
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Admin can delete
CREATE POLICY "Admin can delete voice analysis" ON public.voice_behavior_analysis
  FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- Quality and management can update
CREATE POLICY "Quality can update voice analysis" ON public.voice_behavior_analysis
  FOR UPDATE USING (
    has_role(auth.uid(), 'admin'::app_role) OR
    has_role(auth.uid(), 'quality'::app_role) OR
    has_role(auth.uid(), 'team_leader'::app_role)
  );
