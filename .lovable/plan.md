

## Plan: Re-add Pool Category Column (Computed from Registration Date)

Add a "Pool" column next to the "Reg. Date" column across all customer tables. The pool is computed dynamically on the frontend using `computePoolCategory()` from `src/lib/poolUtils.ts` — no database changes needed.

### Changes

**All three files**: `src/pages/MyCustomers.tsx`, `src/components/customers/AssignedCustomersTab.tsx`, `src/components/customers/TeamCustomersTab.tsx`

1. Import `computePoolCategory` from `@/lib/poolUtils`
2. Add a **"Pool"** column header after "Reg. Date"
3. In each table row, render a color-coded badge:
   - **M0** → green badge
   - **M1** → blue badge
   - **UPGRADE** → amber badge
   - **PERIOD** → gray badge
   - **UNKNOWN** → muted text "—"
4. The value is computed live from `registration_date` using `computePoolCategory(row.registration_date)`

No database migration needed — the pool is derived purely from the existing `registration_date` field at render time.

