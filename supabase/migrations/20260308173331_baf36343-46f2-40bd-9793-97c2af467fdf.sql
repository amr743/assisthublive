
ALTER TABLE public.dpr_reports ADD COLUMN IF NOT EXISTS referral_submissions integer DEFAULT 0;
ALTER TABLE public.dpr_reports ADD COLUMN IF NOT EXISTS referral_show_up integer DEFAULT 0;
ALTER TABLE public.dpr_reports ADD COLUMN IF NOT EXISTS referral_paid_count integer DEFAULT 0;
