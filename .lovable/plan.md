

# Plan: Auto-load All Customer Data

## Problem
With 2019 leads imported, the current 500-row pagination requires users to click "Load More" multiple times. Users expect to see all their leads immediately. Additionally, the enrichment query in `AssignedCustomersTab` uses `.in('student_id', studentIds)` which silently caps at 1000 rows from Supabase, potentially missing customer data.

## Changes

### 1. `src/pages/MyCustomers.tsx` — Auto-fetch all pages
Replace the manual "Load More" pattern with an auto-loading loop that fetches all pages on mount:
```typescript
const fetchCustomers = async () => {
  setIsLoading(true);
  let allRows: CustomerRow[] = [];
  let offset = 0;
  const PAGE_SIZE = 1000;
  try {
    while (true) {
      const { data, count, error } = await supabase
        .from('customers')
        .select('...', { count: offset === 0 ? 'exact' : undefined })
        .order('updated_at', { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);
      if (error) throw error;
      allRows = [...allRows, ...(data || [])];
      if (offset === 0) setTotalCount(count ?? 0);
      if (!data || data.length < PAGE_SIZE) break;
      offset += PAGE_SIZE;
    }
    setCustomers(allRows);
    setHasMore(false);
  } finally { setIsLoading(false); }
};
```
Remove `loadMore` parameter, `loadingMore` state, and "Load More" button.

### 2. `src/components/customers/TeamCustomersTab.tsx` — Same auto-fetch
Apply the same auto-loading loop pattern. Also batch the profiles lookup in chunks of 500 to avoid `.in()` limits.

### 3. `src/components/customers/AssignedCustomersTab.tsx` — Fix enrichment query limit
The RPC returns all leads (no limit), but the `.in('student_id', studentIds)` enrichment query is capped at 1000 by Supabase. Fix by batching:
```typescript
// Batch student IDs in chunks of 500 for the .in() query
const BATCH = 500;
let allCustomers: any[] = [];
for (let i = 0; i < studentIds.length; i += BATCH) {
  const batch = studentIds.slice(i, i + BATCH);
  const { data } = await supabase
    .from('customers')
    .select('...')
    .in('student_id', batch);
  allCustomers = [...allCustomers, ...(data || [])];
}
```

### Files Modified
- `src/pages/MyCustomers.tsx`
- `src/components/customers/TeamCustomersTab.tsx`
- `src/components/customers/AssignedCustomersTab.tsx`

