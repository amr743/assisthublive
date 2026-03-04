

## Plan: Add `class_consumption_last_month` to Leads DB + Auto-Sync Profiles via Database Trigger

### Problem Summary
1. `leads_database` table lacks `class_consumption_last_month` column — the value is parsed from Excel but not stored in leads
2. `AssignedCustomersTab` queries `leads_database` via `get_leads_by_cm_name` RPC with exact case-sensitive match — `EGLP-amrwael` (in data) does not match `EGLP-AmrWael` (in profile)
3. Profile creation (Phase 2 in LeadsImporter) runs in the frontend — should be automated via a database trigger so it happens reliably on every import

### Solution

#### 1. Database Migration

**Add column to `leads_database`:**
```sql
ALTER TABLE public.leads_database 
ADD COLUMN IF NOT EXISTS class_consumption_last_month numeric DEFAULT 0;
```

**Fix the `get_leads_by_cm_name` function** to use case-insensitive matching:
```sql
CREATE OR REPLACE FUNCTION get_leads_by_cm_name(p_cm_name text)
RETURNS SETOF leads_database
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM public.leads_database 
  WHERE LOWER(TRIM(cm_name)) = LOWER(TRIM(p_cm_name)) 
  ORDER BY student_id;
$$;
```

**Create a trigger function** that auto-creates/updates a `customers` row whenever a `leads_database` row is inserted or updated:
```sql
CREATE OR REPLACE FUNCTION sync_lead_to_customer()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  matched_user_id uuid;
  existing_customer_id uuid;
BEGIN
  -- Match CRM name to a user (case-insensitive)
  SELECT p.user_id INTO matched_user_id
  FROM profiles p
  WHERE LOWER(TRIM(p.crm_name)) = LOWER(TRIM(NEW.cm_name))
  LIMIT 1;

  -- If no match, skip (admin will handle via frontend fallback)
  IF matched_user_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Check if customer already exists
  SELECT id INTO existing_customer_id
  FROM customers WHERE student_id = NEW.student_id;

  IF existing_customer_id IS NOT NULL THEN
    -- Update existing
    UPDATE customers SET
      student_level = NEW.student_level,
      class_consumption_pct = NEW.class_consumption_this_month,
      class_consumption_last_month = NEW.class_consumption_last_month,
      pool_category = NEW.pool_category,
      created_by = matched_user_id,
      updated_at = NOW()
    WHERE id = existing_customer_id;
  ELSE
    -- Create new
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

CREATE TRIGGER trg_sync_lead_to_customer
AFTER INSERT OR UPDATE ON public.leads_database
FOR EACH ROW
EXECUTE FUNCTION sync_lead_to_customer();
```

#### 2. LeadsImporter.tsx Changes

- **Phase 1**: Include `class_consumption_last_month` in the upsert to `leads_database`
- **Remove Phase 2** (customer profile sync) entirely — the database trigger now handles this automatically
- Update the import results to reflect that profile sync is handled by the backend

#### 3. No Changes Needed to Frontend Display

- `AssignedCustomersTab` already works once the RPC is fixed (case-insensitive)
- `MyCustomers.tsx` and `TeamCustomersTab.tsx` already read from `customers` table with proper RLS
- The 39 leads for `EGLP-AmrWael` already have customer profiles created; future imports will auto-sync via trigger

### Files to Change

| File | Change |
|------|--------|
| **Migration** | Add column, fix RPC, create trigger |
| `src/components/sharepoint/LeadsImporter.tsx` | Store `class_consumption_last_month` in Phase 1 upsert; remove Phase 2 (customer sync) since trigger handles it |

