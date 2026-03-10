

# Plan: Auto-refresh Rankings on DPR Data Changes

## Problem
The home page `RankingCard` and the `DPRReportTable` only fetch rankings on mount (or when config/role changes). When new metrics are imported and `dpr_reports` is updated, rankings don't refresh until the user reloads the page.

## Changes

### 1. `src/components/home/RankingCard.tsx`
- Add a **realtime subscription** to `dpr_reports` table changes (`INSERT`, `UPDATE`)
- When a change is detected, re-call `fetchTopPerformers()` to recompute weighted KPI rankings and category leaders
- Clean up subscription on unmount

### 2. `src/components/dashboard/DPRReportTable.tsx`
- Add a **realtime subscription** to `dpr_reports` table changes
- When data changes, re-call `fetchDPRData()` so the rank column (computed via `calculateWeightedKPI`) updates live
- This ensures the DPR table rank order stays in sync with the home page

### Technical detail
Both components will subscribe to `postgres_changes` on `public.dpr_reports`:

```typescript
const channel = supabase
  .channel('dpr-ranking-updates')
  .on('postgres_changes', {
    event: '*',
    schema: 'public',
    table: 'dpr_reports'
  }, () => {
    fetchTopPerformers(); // or fetchDPRData()
  })
  .subscribe();
```

No database changes needed — `dpr_reports` is already in `supabase_realtime` publication or will be added.

