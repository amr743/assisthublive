-- Remove anon access to validate_admin_key function
-- This ensures only authenticated users (or service role via edge functions) can validate admin keys

-- Revoke EXECUTE from anon role
REVOKE EXECUTE ON FUNCTION public.validate_admin_key(text) FROM anon;

-- Keep authenticated access for edge functions using service role
-- (service role inherits authenticated permissions)
-- GRANT EXECUTE ON FUNCTION public.validate_admin_key(text) TO authenticated; -- already granted

COMMENT ON FUNCTION public.validate_admin_key(text) IS 'Validates admin keys against bcrypt hashes. Access restricted to authenticated users only (anon access removed for security).';