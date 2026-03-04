

## Plan: Create Customer Profiles from Existing 780 Leads

### Problem
780 leads were imported into `leads_database` but no customer profiles were created in `customers` (the table is empty). The profiles need to be created and assigned to the correct agent based on CRM name matching.

### Solution
Run a single SQL migration that bulk-inserts customer profiles from `leads_database`, joining on `profiles.crm_name` to set the correct `created_by` (owner). All 780 leads have matching CRM names in the system.

### Database Migration

```sql
INSERT INTO public.customers (
  student_id, name, age, phone, student_level,
  class_consumption_pct, pool_category, created_by,
  updated_at
)
SELECT
  l.student_id,
  'Unknown',
  0,
  '—',
  l.student_level,
  l.class_consumption_this_month,
  l.pool_category,
  p.user_id,
  NOW()
FROM public.leads_database l
JOIN public.profiles p
  ON LOWER(TRIM(p.crm_name)) = LOWER(TRIM(l.cm_name))
ON CONFLICT (student_id) DO NOTHING;
```

### What This Does
- Creates 780 customer profiles with name defaulted to "Unknown" (flagged as incomplete)
- Each profile is owned by the agent whose CRM name matches the lead's "LP employee assigned" column
- Team leaders who have leads assigned to their CRM name will see those profiles under their "Assigned Customers" tab
- All team members' profiles are visible to team leaders via the "Team's Customers" tab (enforced by existing RLS)
- Class consumption and pool category are populated from the leads data
- No code changes needed -- the existing `MyCustomers` page and `AssignedCustomersTab` already query from the `customers` table with proper RLS filtering

### No Code Changes Required
The existing frontend already handles everything:
- `MyCustomers.tsx` queries `customers` filtered by RLS (agents see `created_by = auth.uid()`)
- `AssignedCustomersTab` shows leads matched by CRM name
- `TeamCustomersTab` shows all team members' customers
- Future imports will continue to auto-create profiles via Phase 2 in `LeadsImporter.tsx`

