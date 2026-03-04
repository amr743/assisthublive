

## Plan: Display `class_consumption_last_month` on Customer Profiles

### Current State
- The database trigger `sync_lead_to_customer` already writes `class_consumption_last_month` from `leads_database` into the `customers` table on every import -- the backend automation is already in place.
- The `customers` table already has the `class_consumption_last_month` column (added in a previous migration).
- However, the frontend `Customer` interface and `CustomerProfileCard` don't include or display this field.

### Changes

#### 1. `src/components/live-call/CustomerSearch.tsx`
- Add `class_consumption_last_month?: number | null` to the `Customer` interface (line ~31, before `iur_unit`).

#### 2. `src/components/live-call/CustomerProfileCard.tsx`
- In the grid that shows Level / Consumption / Pool / Freeze (lines 362-396), expand from 4 columns to 5 and add a "Last Month" card displaying `customer.class_consumption_last_month ?? '—'` between Consumption and Pool.

#### 3. `src/pages/CustomerProfile.tsx`
- Ensure the `loadCustomer` query fetches `class_consumption_last_month` -- currently it uses `select('*')` so no change needed here.

### No Database Changes Needed
The trigger and column already exist. This is purely a frontend wiring task.

### Files Changed

| File | Change |
|------|--------|
| `src/components/live-call/CustomerSearch.tsx` | Add `class_consumption_last_month` to `Customer` interface |
| `src/components/live-call/CustomerProfileCard.tsx` | Add "Last Month" consumption card in the stats grid |

