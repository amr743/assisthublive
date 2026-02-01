-- Create enum for user status types
CREATE TYPE public.user_status_type AS ENUM (
  'unavailable',
  'available',
  'coaching',
  'break_15',
  'lunch_60',
  'management_activity'
);

-- Create user_status table for AUX tracking
CREATE TABLE public.user_status (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status user_status_type NOT NULL DEFAULT 'unavailable',
  status_started_at timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

-- Create status history for occupancy tracking
CREATE TABLE public.user_status_history (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status user_status_type NOT NULL,
  started_at timestamp with time zone NOT NULL,
  ended_at timestamp with time zone,
  duration_minutes integer,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Create agent_metrics table for periodic metrics snapshots
CREATE TABLE public.agent_metrics (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period_start date NOT NULL,
  period_end date NOT NULL,
  -- Class consumption metrics
  total_leads integer DEFAULT 0,
  class_1_plus_pct numeric(5,2) DEFAULT 0,
  class_8_plus_pct numeric(5,2) DEFAULT 0,
  class_12_plus_pct numeric(5,2) DEFAULT 0,
  -- SOP metrics
  sop_first_call_total integer DEFAULT 0,
  sop_first_call_ontime_pct numeric(5,2) DEFAULT 0,
  sop_absence_total integer DEFAULT 0,
  sop_absence_ontime_pct numeric(5,2) DEFAULT 0,
  sop_class_interruption_total integer DEFAULT 0,
  sop_class_interruption_ontime_pct numeric(5,2) DEFAULT 0,
  sop_total integer DEFAULT 0,
  sop_avg_ontime_pct numeric(5,2) DEFAULT 0,
  -- Referral metrics
  referral_leads_target integer DEFAULT 0,
  referral_leads_achieved integer DEFAULT 0,
  referral_paid_target integer DEFAULT 0,
  referral_paid_achieved integer DEFAULT 0,
  -- Quality score (from audits)
  quality_score_avg numeric(5,2),
  total_audits integer DEFAULT 0,
  -- Coaching metrics (for seniors/coaches/TLs)
  coaching_tickets_completed integer DEFAULT 0,
  coaching_tickets_pending integer DEFAULT 0,
  calls_monitored integer DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(user_id, period_start, period_end)
);

-- Enable RLS
ALTER TABLE public.user_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_metrics ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_status
CREATE POLICY "Users can view and update their own status"
ON public.user_status FOR ALL
USING (auth.uid() = user_id);

CREATE POLICY "Team leaders can view team status"
ON public.user_status FOR SELECT
USING (
  has_role(auth.uid(), 'team_leader') AND 
  user_id IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);

CREATE POLICY "Management can view all status"
ON public.user_status FOR SELECT
USING (has_role_or_higher(auth.uid(), 2));

-- RLS Policies for user_status_history
CREATE POLICY "Users can view their own history"
ON public.user_status_history FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Team leaders can view team history"
ON public.user_status_history FOR SELECT
USING (
  has_role(auth.uid(), 'team_leader') AND 
  user_id IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);

CREATE POLICY "Management can view all history"
ON public.user_status_history FOR SELECT
USING (has_role_or_higher(auth.uid(), 2));

CREATE POLICY "System can insert history"
ON public.user_status_history FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- RLS Policies for agent_metrics
CREATE POLICY "Users can view their own metrics"
ON public.agent_metrics FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Seniors can view small team metrics"
ON public.agent_metrics FOR SELECT
USING (
  has_role(auth.uid(), 'senior_agent') AND 
  user_id IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);

CREATE POLICY "Coaches can view small team metrics"
ON public.agent_metrics FOR SELECT
USING (
  has_role(auth.uid(), 'coach') AND 
  user_id IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);

CREATE POLICY "Team leaders can view team metrics"
ON public.agent_metrics FOR SELECT
USING (
  has_role(auth.uid(), 'team_leader') AND 
  user_id IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);

CREATE POLICY "Management can view all metrics"
ON public.agent_metrics FOR SELECT
USING (has_role_or_higher(auth.uid(), 2));

CREATE POLICY "Admins can manage metrics"
ON public.agent_metrics FOR ALL
USING (has_role(auth.uid(), 'admin'));

-- Triggers for status history
CREATE OR REPLACE FUNCTION public.log_status_change()
RETURNS TRIGGER AS $$
BEGIN
  -- Close previous status entry
  UPDATE public.user_status_history
  SET ended_at = now(),
      duration_minutes = EXTRACT(EPOCH FROM (now() - started_at)) / 60
  WHERE user_id = NEW.user_id AND ended_at IS NULL;
  
  -- Insert new status entry
  INSERT INTO public.user_status_history (user_id, status, started_at)
  VALUES (NEW.user_id, NEW.status, now());
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_status_change
AFTER UPDATE OF status ON public.user_status
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION public.log_status_change();

-- Function to initialize user status on profile creation
CREATE OR REPLACE FUNCTION public.init_user_status()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.user_status (user_id, status)
  VALUES (NEW.user_id, 'unavailable')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_profile_created_init_status
AFTER INSERT ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.init_user_status();

-- Update triggers
CREATE TRIGGER update_user_status_updated_at
BEFORE UPDATE ON public.user_status
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_agent_metrics_updated_at
BEFORE UPDATE ON public.agent_metrics
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();