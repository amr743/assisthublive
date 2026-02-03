-- Create a security-definer function to allow looking up email by CRM name during login
-- This bypasses RLS to allow the login flow to work

CREATE OR REPLACE FUNCTION public.get_login_email_by_crm(crm_name_input TEXT)
RETURNS TABLE(email TEXT, fiftyone_email TEXT) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT p.email, p.fiftyone_email
  FROM public.profiles p
  WHERE p.crm_name = crm_name_input
  LIMIT 1;
END;
$$;

-- Grant execute permission to anon role (unauthenticated users)
GRANT EXECUTE ON FUNCTION public.get_login_email_by_crm(TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.get_login_email_by_crm(TEXT) TO authenticated;