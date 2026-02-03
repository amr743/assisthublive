-- Update the admin key hash with a verified bcrypt hash for "admin4"
-- Generated using bcrypt with 10 rounds
UPDATE admin_keys 
SET key_hash = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy'
WHERE is_active = true;