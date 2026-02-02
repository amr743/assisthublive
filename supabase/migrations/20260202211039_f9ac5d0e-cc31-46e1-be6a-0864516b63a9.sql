-- Add RESTRICTIVE RLS policies for admin_keys table to block all write operations
-- This ensures no authenticated users can modify admin keys

-- Block INSERT operations
CREATE POLICY "No direct insert to admin_keys"
ON public.admin_keys
FOR INSERT
TO authenticated
WITH CHECK (false);

-- Block UPDATE operations  
CREATE POLICY "No direct update to admin_keys"
ON public.admin_keys
FOR UPDATE
TO authenticated
USING (false);

-- Block DELETE operations
CREATE POLICY "No direct delete from admin_keys"
ON public.admin_keys
FOR DELETE
TO authenticated
USING (false);