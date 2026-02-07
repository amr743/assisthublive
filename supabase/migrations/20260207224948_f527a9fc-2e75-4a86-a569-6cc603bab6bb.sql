-- Add student_level to leads_database
ALTER TABLE public.leads_database ADD COLUMN IF NOT EXISTS student_level text;

-- Add student_level to customers table for profile sync
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS student_level text;