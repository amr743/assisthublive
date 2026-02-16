-- Add storage metadata for call audits
ALTER TABLE public.call_audits ADD COLUMN IF NOT EXISTS audio_storage_path text;
ALTER TABLE public.call_audits ADD COLUMN IF NOT EXISTS audio_bucket text;
ALTER TABLE public.call_audits ADD COLUMN IF NOT EXISTS remark_screenshot_path text;
ALTER TABLE public.call_audits ADD COLUMN IF NOT EXISTS remark_screenshot_bucket text;

-- Expand coaching tickets with audit context and media
ALTER TABLE public.coaching_tickets ADD COLUMN IF NOT EXISTS overall_score numeric(5,2);
ALTER TABLE public.coaching_tickets ADD COLUMN IF NOT EXISTS scorecard_data jsonb DEFAULT '{}'::jsonb;
ALTER TABLE public.coaching_tickets ADD COLUMN IF NOT EXISTS audio_storage_path text;
ALTER TABLE public.coaching_tickets ADD COLUMN IF NOT EXISTS audio_bucket text;
ALTER TABLE public.coaching_tickets ADD COLUMN IF NOT EXISTS transcript text;
ALTER TABLE public.coaching_tickets ADD COLUMN IF NOT EXISTS analysis jsonb;
ALTER TABLE public.coaching_tickets ADD COLUMN IF NOT EXISTS remark_screenshot_path text;
ALTER TABLE public.coaching_tickets ADD COLUMN IF NOT EXISTS remark_screenshot_bucket text;
ALTER TABLE public.coaching_tickets ADD COLUMN IF NOT EXISTS agent_remark text;

-- Store ticket screenshot metadata for retrieval
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS screenshot_storage_path text;
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS screenshot_bucket text;

-- Remove fixed/unfixed from leads database and simplify lead search function
ALTER TABLE public.leads_database DROP COLUMN IF EXISTS fixed_status;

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
  student_level text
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
    ld.student_level
  FROM public.leads_database ld
  WHERE ld.student_id = _student_id
  LIMIT 1;
END;
$$;
