-- Phase 1: Add gmail_email column to profiles table (if not already added)
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS gmail_email TEXT;

-- Migrate existing recovery_email data that ends with @gmail.com
UPDATE public.profiles 
SET gmail_email = recovery_email 
WHERE recovery_email ILIKE '%@gmail.com' AND gmail_email IS NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.profiles.gmail_email IS 'Primary Gmail address for OTP, password reset, and welcome emails';

-- Drop the existing function to change return type
DROP FUNCTION IF EXISTS public.get_login_email_by_crm(text);

-- Recreate with new return type (gmail_email instead of fiftyone_email)
CREATE OR REPLACE FUNCTION public.get_login_email_by_crm(crm_name_input text)
RETURNS TABLE(email text, gmail_email text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  RETURN QUERY
  SELECT p.email, p.gmail_email
  FROM public.profiles p
  WHERE p.crm_name = crm_name_input
  LIMIT 1;
END;
$$;