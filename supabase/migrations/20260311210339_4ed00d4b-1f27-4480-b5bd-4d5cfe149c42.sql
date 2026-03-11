-- Clean up expired freeze months (before current month 2026-03)
-- Keep only months >= 2026-03 (current month and future)
UPDATE customers 
SET freeze_months = (
  SELECT COALESCE(array_agg(m ORDER BY m), '{}')
  FROM unnest(freeze_months) AS m 
  WHERE m >= '2026-03'
)
WHERE array_length(freeze_months, 1) > 0;