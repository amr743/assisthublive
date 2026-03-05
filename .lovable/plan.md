

## Plan: Make Pool Categories Auto-Update Without Re-Import

### Problem
The current `compute_pool_category` SQL function already uses calendar-month difference (changes on the 1st of each month), which is correct. However, `pool_category` is only recalculated when leads are re-imported. Between imports, the stored value becomes stale.

### Solution
Instead of relying on the stored `pool_category`, compute it dynamically at query time using the `registration_date` column. This ensures pools always reflect the current month without needing re-imports or cron jobs.

### Changes

**1. Database: Create a view or update the RPC** 
- Update `get_leads_by_cm_name` RPC to return `compute_pool_category(registration_date)` as `pool_category` instead of the stored column
- Create a new SQL migration that:
  - Backfills `registration_date` on existing `leads_database` and `customers` rows where it's NULL (set to `created_at` date as fallback)
  - Updates all existing `pool_category` values using `compute_pool_category(registration_date)`

**2. Frontend: Compute pool dynamically for direct queries**
- In `TeamCustomersTab.tsx` and `MyCustomers.tsx`, after fetching customers, recompute pool from `registration_date` client-side before display (same month-diff logic already exists in LeadsImporter)
- Extract the `computePool` helper into a shared utility (`src/lib/poolUtils.ts`) used by all customer views
- In `AssignedCustomersTab.tsx`, same approach: override `pool_category` with computed value from `registration_date`

**3. Shared utility: `src/lib/poolUtils.ts`**
```typescript
export function computePoolCategory(registrationDate: string | null): string {
  if (!registrationDate) return 'UNKNOWN';
  const now = new Date();
  const reg = new Date(registrationDate);
  const monthsDiff = (now.getFullYear() * 12 + now.getMonth()) - (reg.getFullYear() * 12 + reg.getMonth());
  if (monthsDiff <= 0) return 'M0';
  if (monthsDiff === 1) return 'M1';
  if (monthsDiff === 2) return 'UPGRADE';
  return 'PERIOD';
}
```

**4. Files to modify:**
| File | Change |
|------|--------|
| `src/lib/poolUtils.ts` | New shared utility for pool computation |
| `src/components/customers/AssignedCustomersTab.tsx` | Import `computePoolCategory`, override `pool_category` from `registration_date` after fetch |
| `src/components/customers/TeamCustomersTab.tsx` | Same: fetch `registration_date`, recompute pool |
| `src/pages/MyCustomers.tsx` | Same: fetch `registration_date`, recompute pool |
| `src/components/live-call/CustomerProfileCard.tsx` | Compute pool from `registration_date` if available |
| SQL migration | Backfill existing data + update `get_leads_by_cm_name` RPC to return computed pool |

This ensures pools are always current regardless of when the last import happened.

