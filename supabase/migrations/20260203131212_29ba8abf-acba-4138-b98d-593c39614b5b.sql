-- First add unique constraint on user_roles.user_id if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_roles_user_id_key'
  ) THEN
    ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_user_id_key UNIQUE (user_id);
  END IF;
END $$;

-- Insert admin profiles if they don't exist (using DO block for conditional logic)
DO $$
DECLARE
  admin_user RECORD;
BEGIN
  FOR admin_user IN 
    SELECT u.id, u.email, u.raw_user_meta_data
    FROM auth.users u
    WHERE u.email IN ('allam@51talk.com', 'amrwael@51talk.com')
  LOOP
    -- Insert profile if not exists
    INSERT INTO public.profiles (user_id, name, email, crm_name, fiftyone_email, position, must_reset_password)
    VALUES (
      admin_user.id,
      COALESCE(admin_user.raw_user_meta_data->>'name', split_part(admin_user.email, '@', 1)),
      admin_user.email,
      CASE 
        WHEN admin_user.email = 'allam@51talk.com' THEN 'EGSS-allam'
        WHEN admin_user.email = 'amrwael@51talk.com' THEN 'egsm-amr'
      END,
      admin_user.email,
      'System Administrator',
      true
    )
    ON CONFLICT (user_id) DO UPDATE SET
      crm_name = EXCLUDED.crm_name,
      fiftyone_email = EXCLUDED.fiftyone_email,
      position = EXCLUDED.position;
    
    -- Insert or update role
    INSERT INTO public.user_roles (user_id, role)
    VALUES (admin_user.id, 'admin')
    ON CONFLICT (user_id) DO UPDATE SET role = 'admin';
  END LOOP;
END $$;