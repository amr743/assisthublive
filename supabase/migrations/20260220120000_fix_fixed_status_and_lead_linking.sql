-- Ensure fixed_status column exists on leads_database (nullable)
ALTER TABLE public.leads_database ADD COLUMN IF NOT EXISTS fixed_status text;

-- Create RPC function to allow agents to update fixed_status on their assigned leads
CREATE OR REPLACE FUNCTION public.update_lead_fixed_status(_student_id text, _fixed_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.leads_database
  SET fixed_status = _fixed_status,
      updated_at = now()
  WHERE student_id = _student_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_lead_fixed_status(text, text) TO authenticated;
