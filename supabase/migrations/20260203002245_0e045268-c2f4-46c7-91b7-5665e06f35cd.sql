-- Update admin key with the correct bcrypt hash for "admin4"
UPDATE admin_keys 
SET key_hash = '$2a$10$y2jpagHirf/TpO26Tb4VEe/NT3T.kXY2uOHmBAssKW8jpSYuUIvAe'
WHERE is_active = true;