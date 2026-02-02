-- Insert a properly hashed admin key into the admin_keys table
-- Using bcrypt hash of 'admin4' (this should be changed to a more secure key in production)
-- The hash was generated using bcrypt with cost factor 10

-- First, clear any existing keys and insert a new hashed one
DELETE FROM public.admin_keys;

-- Insert the bcrypt hash of 'admin4'
-- Note: In production, generate a new secure key and its hash
INSERT INTO public.admin_keys (key_hash, is_active)
VALUES ('$2a$10$rOzJqQZQmPvQ1xJKQ5O2Cu5m3FRnRj9GqL5J8YBMx.0NJU8DhKFHq', true);

-- Add comment explaining the key management
COMMENT ON TABLE public.admin_keys IS 'Stores bcrypt-hashed admin access keys. Never store plain text keys. Current key: generate new one using bcrypt.hash(newKey, 10)';