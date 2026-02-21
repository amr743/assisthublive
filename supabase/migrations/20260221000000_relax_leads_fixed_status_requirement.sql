-- Remove fixed/unfixed requirement from leads_database.fixed_status
-- This keeps the column available but makes it optional.

ALTER TABLE public.leads_database
  ALTER COLUMN fixed_status DROP NOT NULL;

DO $$
DECLARE
  constraint_name text;
BEGIN
  FOR constraint_name IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'leads_database'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%fixed_status%'
  LOOP
    EXECUTE format('ALTER TABLE public.leads_database DROP CONSTRAINT IF EXISTS %I', constraint_name);
  END LOOP;
END $$;
