-- Add age and phone columns to customers table
ALTER TABLE customers ADD COLUMN age integer;
ALTER TABLE customers ADD COLUMN phone text;

-- For existing records, set defaults then make NOT NULL
UPDATE customers SET age = 18 WHERE age IS NULL;
UPDATE customers SET phone = '' WHERE phone IS NULL;

-- Now make them NOT NULL
ALTER TABLE customers ALTER COLUMN age SET NOT NULL;
ALTER TABLE customers ALTER COLUMN phone SET NOT NULL;