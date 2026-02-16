-- Add missing fixed_status column to leads_database table
-- The LeadsImporter component references this column for import/upsert,
-- and the search_lead_by_student_id function already returns it,
-- but the column was never added to the actual table.
ALTER TABLE public.leads_database ADD COLUMN IF NOT EXISTS fixed_status text;
