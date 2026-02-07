
-- Fix 1: Case-insensitive, trimmed CRM lookup with is_active check
CREATE OR REPLACE FUNCTION public.get_login_email_by_crm(crm_name_input text)
RETURNS TABLE(email text, gmail_email text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT p.email, p.gmail_email
  FROM public.profiles p
  WHERE LOWER(TRIM(p.crm_name)) = LOWER(TRIM(crm_name_input))
    AND (p.is_active = true OR p.is_active IS NULL)
  LIMIT 1;
END;
$$;

-- Fix 2: Clean up whitespace in existing CRM names
UPDATE profiles SET crm_name = TRIM(crm_name) WHERE crm_name IS NOT NULL AND crm_name != TRIM(crm_name);

-- Fix corrupted email for Ibrahim Magdy
UPDATE profiles SET email = 'ibrahimmag@assisthub.live' WHERE user_id = '0a6b0bbd-0166-402c-8621-427cdb0cdd97';
