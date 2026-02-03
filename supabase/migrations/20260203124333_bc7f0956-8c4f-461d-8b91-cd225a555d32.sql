-- Drop and recreate with proper schema reference
DROP FUNCTION IF EXISTS public.validate_admin_key(text);

-- Create the validate_admin_key function with explicit extensions schema
CREATE OR REPLACE FUNCTION public.validate_admin_key(input_key text)
RETURNS TABLE(
  is_valid boolean,
  key_id uuid,
  linked_user_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  key_record RECORD;
BEGIN
  -- Loop through active admin keys and check for match
  FOR key_record IN 
    SELECT ak.id, ak.key_hash, ak.linked_user_id 
    FROM admin_keys ak 
    WHERE ak.is_active = true
  LOOP
    -- Use crypt to compare passwords (bcrypt comparison)
    -- The crypt function compares the input against the stored hash
    IF key_record.key_hash = extensions.crypt(input_key, key_record.key_hash) THEN
      -- Update last_used_at
      UPDATE admin_keys 
      SET last_used_at = now() 
      WHERE id = key_record.id;
      
      RETURN QUERY SELECT true, key_record.id, key_record.linked_user_id;
      RETURN;
    END IF;
  END LOOP;
  
  -- No match found
  RETURN QUERY SELECT false, NULL::uuid, NULL::uuid;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.validate_admin_key(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.validate_admin_key(text) TO anon;