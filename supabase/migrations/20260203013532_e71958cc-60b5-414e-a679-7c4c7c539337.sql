-- Add linked_user_id column to admin_keys table
-- This allows admin keys to be associated with specific user accounts
ALTER TABLE public.admin_keys 
ADD COLUMN linked_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.admin_keys.linked_user_id IS 'Links admin key to a specific user account for personalized admin login';