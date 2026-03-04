
-- 1. Add class_consumption_last_month to leads_database
ALTER TABLE public.leads_database 
ADD COLUMN IF NOT EXISTS class_consumption_last_month numeric DEFAULT 0;

-- 2. Fix get_leads_by_cm_name to use case-insensitive matching
CREATE OR REPLACE FUNCTION public.get_leads_by_cm_name(p_cm_name text)
RETURNS SETOF leads_database
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM public.leads_database 
  WHERE LOWER(TRIM(cm_name)) = LOWER(TRIM(p_cm_name)) 
  ORDER BY student_id;
$$;

-- 3. Create trigger function for auto-syncing leads to customers
CREATE OR REPLACE FUNCTION public.sync_lead_to_customer()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  matched_user_id uuid;
  existing_customer_id uuid;
BEGIN
  SELECT p.user_id INTO matched_user_id
  FROM profiles p
  WHERE LOWER(TRIM(p.crm_name)) = LOWER(TRIM(NEW.cm_name))
  LIMIT 1;

  IF matched_user_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT id INTO existing_customer_id
  FROM customers WHERE student_id = NEW.student_id;

  IF existing_customer_id IS NOT NULL THEN
    UPDATE customers SET
      student_level = NEW.student_level,
      class_consumption_pct = NEW.class_consumption_this_month,
      class_consumption_last_month = NEW.class_consumption_last_month,
      pool_category = NEW.pool_category,
      created_by = matched_user_id,
      updated_at = NOW()
    WHERE id = existing_customer_id;
  ELSE
    INSERT INTO customers (student_id, name, age, phone, student_level,
      class_consumption_pct, class_consumption_last_month, pool_category,
      created_by, updated_at)
    VALUES (NEW.student_id, 'Unknown', 0, '—', NEW.student_level,
      NEW.class_consumption_this_month, NEW.class_consumption_last_month,
      NEW.pool_category, matched_user_id, NOW());
  END IF;

  RETURN NEW;
END;
$$;

-- 4. Create the trigger
CREATE TRIGGER trg_sync_lead_to_customer
AFTER INSERT OR UPDATE ON public.leads_database
FOR EACH ROW
EXECUTE FUNCTION public.sync_lead_to_customer();
