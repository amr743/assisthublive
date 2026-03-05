
-- Backfill registration_date from created_at where NULL
UPDATE leads_database SET registration_date = created_at::date WHERE registration_date IS NULL;
UPDATE customers SET registration_date = created_at::date WHERE registration_date IS NULL;

-- Recompute all pool_category values
UPDATE leads_database SET pool_category = compute_pool_category(registration_date);
UPDATE customers SET pool_category = compute_pool_category(registration_date);
