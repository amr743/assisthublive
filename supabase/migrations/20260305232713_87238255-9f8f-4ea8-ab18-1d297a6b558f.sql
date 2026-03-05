
ALTER TABLE public.dpr_reports 
  ADD COLUMN IF NOT EXISTS iur_achievement_pct numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iur_target_pct numeric DEFAULT 40,
  ADD COLUMN IF NOT EXISTS weighted_kpi_score numeric DEFAULT 0;

ALTER TABLE public.agent_metrics
  ADD COLUMN IF NOT EXISTS iur_achievement_pct numeric DEFAULT 0;
