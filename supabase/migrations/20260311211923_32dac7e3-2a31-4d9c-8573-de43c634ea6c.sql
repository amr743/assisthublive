-- Robust freeze update function that works for all authenticated users
-- and only updates freeze_months on customers.
CREATE OR REPLACE FUNCTION public.update_customer_freeze_months(
  _customer_id uuid,
  _freeze_months text[]
)
RETURNS public.customers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _normalized text[];
  _updated public.customers;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT COALESCE(array_agg(m ORDER BY m), '{}')
  INTO _normalized
  FROM (
    SELECT DISTINCT m
    FROM unnest(COALESCE(_freeze_months, '{}')) AS m
    WHERE m ~ '^\d{4}-(0[1-9]|1[0-2])$'
  ) deduped;

  UPDATE public.customers
  SET freeze_months = _normalized,
      updated_at = now()
  WHERE id = _customer_id
  RETURNING * INTO _updated;

  IF _updated.id IS NULL THEN
    RAISE EXCEPTION 'Customer not found';
  END IF;

  RETURN _updated;
END;
$$;

REVOKE ALL ON FUNCTION public.update_customer_freeze_months(uuid, text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_customer_freeze_months(uuid, text[]) TO authenticated;