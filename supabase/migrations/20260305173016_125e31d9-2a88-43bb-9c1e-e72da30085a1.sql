
-- 1. Add registration_date to leads_database
ALTER TABLE public.leads_database ADD COLUMN IF NOT EXISTS registration_date date;

-- 2. Add registration_date to customers
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS registration_date date;

-- 3. Create compute_pool_category function
CREATE OR REPLACE FUNCTION public.compute_pool_category(reg_date date)
RETURNS text
LANGUAGE sql
STABLE
SET search_path = 'public'
AS $$
  SELECT CASE
    WHEN reg_date IS NULL THEN 'UNKNOWN'
    WHEN (EXTRACT(YEAR FROM CURRENT_DATE) * 12 + EXTRACT(MONTH FROM CURRENT_DATE))
       - (EXTRACT(YEAR FROM reg_date) * 12 + EXTRACT(MONTH FROM reg_date)) = 0 THEN 'M0'
    WHEN (EXTRACT(YEAR FROM CURRENT_DATE) * 12 + EXTRACT(MONTH FROM CURRENT_DATE))
       - (EXTRACT(YEAR FROM reg_date) * 12 + EXTRACT(MONTH FROM reg_date)) = 1 THEN 'M1'
    WHEN (EXTRACT(YEAR FROM CURRENT_DATE) * 12 + EXTRACT(MONTH FROM CURRENT_DATE))
       - (EXTRACT(YEAR FROM reg_date) * 12 + EXTRACT(MONTH FROM reg_date)) = 2 THEN 'UPGRADE'
    ELSE 'PERIOD'
  END;
$$;

-- 4. Update sync_lead_to_customer trigger to include registration_date and compute pool
CREATE OR REPLACE FUNCTION public.sync_lead_to_customer()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  matched_user_id uuid;
  existing_customer_id uuid;
  computed_pool text;
BEGIN
  SELECT p.user_id INTO matched_user_id
  FROM profiles p
  WHERE LOWER(TRIM(p.crm_name)) = LOWER(TRIM(NEW.cm_name))
  LIMIT 1;

  IF matched_user_id IS NULL THEN
    RETURN NEW;
  END IF;

  computed_pool := compute_pool_category(NEW.registration_date);

  SELECT id INTO existing_customer_id
  FROM customers WHERE student_id = NEW.student_id;

  IF existing_customer_id IS NOT NULL THEN
    UPDATE customers SET
      student_level = NEW.student_level,
      class_consumption_pct = NEW.class_consumption_this_month,
      class_consumption_last_month = NEW.class_consumption_last_month,
      pool_category = computed_pool,
      registration_date = NEW.registration_date,
      created_by = matched_user_id,
      updated_at = NOW()
    WHERE id = existing_customer_id;
  ELSE
    INSERT INTO customers (student_id, name, age, phone, student_level,
      class_consumption_pct, class_consumption_last_month, pool_category,
      registration_date, created_by, updated_at)
    VALUES (NEW.student_id, 'Unknown', 0, '—', NEW.student_level,
      NEW.class_consumption_this_month, NEW.class_consumption_last_month,
      computed_pool, NEW.registration_date, matched_user_id, NOW());
  END IF;

  RETURN NEW;
END;
$function$;
