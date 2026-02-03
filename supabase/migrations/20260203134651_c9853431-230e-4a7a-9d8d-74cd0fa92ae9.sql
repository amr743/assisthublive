-- Add phone_number column to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS phone_number text;

-- Add comment for documentation
COMMENT ON COLUMN public.profiles.phone_number IS 'Employee phone number with country code';