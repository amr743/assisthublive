

# Plan: Add "View More / Load All" to My Customers

## Problem
All customer views are capped at 500 rows (`.limit(500)`). Admins import all leads, but users only see the first 500. Users need a way to load all their data.

## Approach
Add pagination with a "Load More" button at the bottom of each customer table. Initially fetch 500 rows, then load 500 more on each click until all data is exhausted. Also show a count indicator ("Showing X of Y").

## Changes

### 1. `src/pages/MyCustomers.tsx` (non-TL view)
- Add `hasMore` state, track total via a separate `.select('id', { count: 'exact', head: true })` query
- Change `fetchCustomers` to accept an `offset` parameter, append results
- Add "Load More" button below the table when `hasMore` is true
- Show "Showing X of Y total" in the card description

### 2. `src/components/customers/AssignedCustomersTab.tsx`
- The RPC `get_leads_by_cm_name` already returns all matching leads (no limit) — no change needed here unless data is large
- Add a similar "Load More" pattern for the enrichment query if needed

### 3. `src/components/customers/TeamCustomersTab.tsx`
- Same pagination pattern as MyCustomers.tsx: offset-based loading with "Load More" button

### Implementation Detail
```typescript
const PAGE_SIZE = 500;
const [totalCount, setTotalCount] = useState(0);
const [hasMore, setHasMore] = useState(false);

const fetchCustomers = async (loadMore = false) => {
  const offset = loadMore ? customers.length : 0;
  const { data, count, error } = await supabase
    .from('customers')
    .select('...columns...', { count: 'exact' })
    .order('updated_at', { ascending: false })
    .range(offset, offset + PAGE_SIZE - 1);
  
  if (!loadMore) {
    setCustomers(data);
  } else {
    setCustomers(prev => [...prev, ...data]);
  }
  setTotalCount(count);
  setHasMore((data?.length ?? 0) === PAGE_SIZE);
};
```

A "Load More" button renders below the table:
```tsx
{hasMore && (
  <Button variant="outline" onClick={() => fetchCustomers(true)}>
    Load More ({customers.length} of {totalCount})
  </Button>
)}
```

### Files Modified
- `src/pages/MyCustomers.tsx`
- `src/components/customers/TeamCustomersTab.tsx`
- `src/components/customers/AssignedCustomersTab.tsx` (minor — remove any limit on enrichment query)

