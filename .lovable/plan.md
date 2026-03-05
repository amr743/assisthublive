

## Plan: Replace Pool System with Registration-Date-Based Pools (M0, M1, UPGRADE, PERIOD)

### Concept

Replace the current consumption-based pool categories (Pool 0, Pool 1-7, Pool 8+) with time-based pools derived from a `registration_date` column:

| Pool | Rule |
|------|------|
| **M0** | Registered in the current month |
| **M1** | Registered 1 month ago |
| **UPGRADE** | Registered 2 months ago |
| **PERIOD** | Registered 3+ months ago |

The pool is **computed dynamically** based on the difference between the current date and the registration date -- no manual updates needed. It auto-advances every month.

### Database Changes

**1. Add `registration_date` column to `leads_database` and `customers`:**

```sql
ALTER TABLE leads_database ADD COLUMN registration_date date;
ALTER TABLE customers ADD COLUMN registration_date date;
```

**2. Create a database function to compute pool from registration_date:**

```sql
CREATE OR REPLACE FUNCTION public.compute_pool_category(reg_date date)
RETURNS text LANGUAGE sql STABLE AS $$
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
```

**3. Update `sync_lead_to_customer` trigger** to also sync `registration_date` from leads to customers.

**4. Update `pool_category` on both tables** via a nightly cron or compute it dynamically in queries. Since the function is `STABLE`, we'll use the computed approach in the frontend and update `pool_category` during each import for backward compatibility.

### LeadsImporter Changes (`src/components/sharepoint/LeadsImporter.tsx`)

- Parse `Registration Date` column from the Excel file (fuzzy match: `registrationdate`, `registration_date`, `reg_date`, `Registration Date`)
- Store it in `leads_database.registration_date`
- Compute `pool_category` dynamically using the month difference logic instead of the consumption-based formula
- Pass `registration_date` through to `customers` via the sync trigger
- Update CSV template to include `Registration Date`

### UI Changes (6 files)

**Replace `getPoolBadge` in all files** to use `pool_category` string directly:

```typescript
const getPoolBadge = (pool: string | null) => {
  switch (pool) {
    case 'M0': return <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/30">M0</Badge>;
    case 'M1': return <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/30">M1</Badge>;
    case 'UPGRADE': return <Badge className="bg-green-500/10 text-green-600 border-green-500/30">Upgrade</Badge>;
    case 'PERIOD': return <Badge className="bg-purple-500/10 text-purple-600 border-purple-500/30">Period</Badge>;
    default: return <Badge variant="outline">N/A</Badge>;
  }
};
```

**Files to update:**
| File | Changes |
|------|---------|
| `src/pages/MyCustomers.tsx` | Update `getPoolBadge`, pool filter dropdown (M0/M1/UPGRADE/PERIOD), remove consumption-based pool logic, replace "Zero Pool" card with "M0" card |
| `src/components/customers/AssignedCustomersTab.tsx` | Same pool badge + card filter updates |
| `src/components/customers/TeamCustomersTab.tsx` | Same pool badge + card filter updates |
| `src/components/live-call/CustomerProfileCard.tsx` | Update pool badge display |
| `src/components/sharepoint/LeadsImporter.tsx` | Parse `registration_date`, compute pool from date, update template |
| `src/components/customers/BulkReassignDialog.tsx` | Update pool display |

### Planner & Game Plan Changes

| File | Changes |
|------|---------|
| `src/pages/Planner.tsx` | Update `DEFAULT_POOLS` to M0/M1/UPGRADE/PERIOD |
| `src/components/planner/TeamPlanPublisher.tsx` | Same pool labels |
| `src/components/planner/AIPlannerChat.tsx` | Update example prompts |
| `supabase/functions/_shared/validation.ts` | Update `VALID_POOL_CATEGORIES` to `['M0', 'M1', 'UPGRADE', 'PERIOD']` |
| `supabase/functions/publish-team-plan/index.ts` | Update `getPoolLeadBreakdown` to filter by `pool_category` string match instead of consumption ranges |

### Sync Trigger Update

Update `sync_lead_to_customer()` to also copy `registration_date` and recompute `pool_category`:

```sql
-- In the UPDATE branch:
registration_date = NEW.registration_date,
pool_category = compute_pool_category(NEW.registration_date)
-- In the INSERT branch: same
```

### How It Works End-to-End

1. Admin imports leads Excel daily -- parser reads `Registration Date` column
2. `pool_category` is computed from `registration_date` using month difference
3. Trigger syncs `registration_date` + computed pool to `customers` table
4. UI reads `pool_category` directly (M0/M1/UPGRADE/PERIOD)
5. Each daily import recomputes all pools automatically since the formula uses `CURRENT_DATE`
6. No cron needed -- pools update naturally on each import since the import touches all rows

