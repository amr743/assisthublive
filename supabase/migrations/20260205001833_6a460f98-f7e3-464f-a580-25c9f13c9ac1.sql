-- Fix leads_database RLS: Admin full access, others can only search by student_id

-- Drop the overly permissive SELECT policy
DROP POLICY IF EXISTS "Authenticated users can view leads" ON public.leads_database;

-- Keep the admin ALL policy (already exists, but ensure it's there)
DROP POLICY IF EXISTS "Admin can manage leads database" ON public.leads_database;
CREATE POLICY "Admin can manage leads database"
  ON public.leads_database
  FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Create a secure function to search leads by student_id only
-- This allows non-admin users to lookup specific students without seeing all leads
CREATE OR REPLACE FUNCTION public.search_lead_by_student_id(_student_id text)
RETURNS TABLE (
  id uuid,
  student_id text,
  student_name text,
  pool_category text,
  cm_name text,
  team_name text,
  class_consumption_this_month numeric,
  class_consumption_total numeric,
  follow_up_status text,
  last_contact_date date
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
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
    ld.last_contact_date
  FROM public.leads_database ld
  WHERE ld.student_id = _student_id
  LIMIT 1;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.search_lead_by_student_id(text) TO authenticated;