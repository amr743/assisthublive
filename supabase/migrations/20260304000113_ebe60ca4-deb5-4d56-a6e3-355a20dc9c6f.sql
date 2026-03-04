
CREATE OR REPLACE FUNCTION public.get_leads_by_cm_name(p_cm_name text)
RETURNS SETOF public.leads_database
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM public.leads_database WHERE cm_name = p_cm_name ORDER BY student_id;
$$;
