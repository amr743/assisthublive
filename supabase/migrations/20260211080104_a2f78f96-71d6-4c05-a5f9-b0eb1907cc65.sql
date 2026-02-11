
-- Drop and recreate the function with new return type
DROP FUNCTION IF EXISTS public.search_lead_by_student_id(text);

CREATE FUNCTION public.search_lead_by_student_id(_student_id text)
RETURNS TABLE(
  id uuid,
  student_id text,
  student_name text,
  pool_category text,
  cm_name text,
  team_name text,
  class_consumption_this_month numeric,
  class_consumption_total numeric,
  follow_up_status text,
  last_contact_date date,
  student_level text,
  fixed_status text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    ld.id,
    ld.student_id,
    ld.student_name,
    ld.pool_category,
    ld.cm_name,
    ld.team_name,
    ld.class_consumption_this_month,
    ld.class_consumption_total,
    ld.follow_up_status,
    ld.last_contact_date,
    ld.student_level,
    ld.fixed_status
  FROM public.leads_database ld
  WHERE ld.student_id = _student_id
  LIMIT 1;
END;
$$;
