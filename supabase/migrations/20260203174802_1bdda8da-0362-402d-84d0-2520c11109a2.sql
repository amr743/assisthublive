-- Deactivate all admin keys (soft delete for audit trail)
UPDATE public.admin_keys SET is_active = false;

-- Add index for faster role lookups
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id_role 
ON public.user_roles(user_id, role);

-- Add comment for recovery_email usage
COMMENT ON COLUMN public.profiles.recovery_email IS 
  'Gmail account for password recovery and identity verification';