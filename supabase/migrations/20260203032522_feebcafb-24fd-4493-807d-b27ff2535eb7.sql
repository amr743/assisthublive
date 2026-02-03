-- Add explicit RESTRICTIVE authentication requirement for profiles table
-- This ensures authentication is ALWAYS required, providing defense in depth
CREATE POLICY "Require authentication for profiles access"
ON public.profiles
AS RESTRICTIVE
FOR ALL
USING (auth.uid() IS NOT NULL);

-- Add explicit RESTRICTIVE authentication requirement for customers table  
-- This blocks any anonymous access attempts even if other policies have bugs
CREATE POLICY "Require authentication for customers access"
ON public.customers
AS RESTRICTIVE
FOR ALL
USING (auth.uid() IS NOT NULL);