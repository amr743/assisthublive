
-- Add full class consumption bracket columns
ALTER TABLE public.dpr_reports 
  ADD COLUMN IF NOT EXISTS class_0_pct numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS class_2_plus_pct numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS class_3_plus_pct numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS class_4_plus_pct numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS class_5_plus_pct numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS class_6_plus_pct numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS class_7_plus_pct numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS class_9_plus_pct numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS class_10_plus_pct numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS class_11_plus_pct numeric DEFAULT 0;

-- Add full SOP breakdown columns
ALTER TABLE public.dpr_reports
  ADD COLUMN IF NOT EXISTS sop_iur_feedback_total integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sop_iur_feedback_pct numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sop_iur_invitation_total integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sop_iur_invitation_pct numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sop_monthly_1_7_total integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sop_monthly_1_7_pct numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sop_monthly_8_11_total integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sop_monthly_8_11_pct numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sop_monthly_12_plus_total integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sop_monthly_12_plus_pct numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sop_total_count integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sop_avg_ontime_pct numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sop_rank_in_team integer DEFAULT 0;

-- Add IUR detail columns
ALTER TABLE public.dpr_reports
  ADD COLUMN IF NOT EXISTS iur_total_students integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iur_booked_students integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iur_booked_rate numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iur_attended_students integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iur_attended_rate numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iur_coverage_rate numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iur_total_classes integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iur_booked_classes integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iur_class_booked_rate numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iur_attended_classes integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iur_class_attended_rate numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iur_absent_classes integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iur_class_coverage_rate numeric DEFAULT 0;

-- Add referral gap columns
ALTER TABLE public.dpr_reports
  ADD COLUMN IF NOT EXISTS referral_leads_gap integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS referral_paid_gap integer DEFAULT 0;
