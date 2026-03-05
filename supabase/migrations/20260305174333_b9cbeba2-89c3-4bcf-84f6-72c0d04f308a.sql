
DROP FUNCTION IF EXISTS public.get_leads_by_cm_name(text);

CREATE OR REPLACE FUNCTION public.get_leads_by_cm_name(p_cm_name text)
RETURNS TABLE(
  id uuid,
  student_id text,
  student_name text,
  cm_name text,
  team_name text,
  pool_category text,
  follow_up_status text,
  student_level text,
  class_consumption_this_month numeric,
  class_consumption_last_month numeric,
  class_consumption_total numeric,
  last_contact_date date,
  import_date date,
  registration_date date
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    ld.id,
    ld.student_id,
    ld.student_name,
    ld.cm_name,
    ld.team_name,
    compute_pool_category(ld.registration_date) as pool_category,
    ld.follow_up_status,
    ld.student_level,
    ld.class_consumption_this_month,
    ld.class_consumption_last_month,
    ld.class_consumption_total,
    ld.last_contact_date,
    ld.import_date,
    ld.registration_date
  FROM leads_database ld
  WHERE lower(trim(ld.cm_name)) = lower(trim(p_cm_name));
$$;
