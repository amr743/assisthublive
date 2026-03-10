

# Plan: IUR Unit Filter + Team Leader Slot Visibility

## 1. Add IUR Unit multi-select filter to all customer views

The `MultiSelectFilter` component currently only accepts `number[]` values. IUR units are stored as strings (e.g., "5", "Unit 5"). I'll create a string-based multi-select filter variant or adapt the existing one, then add it to all three customer views.

### Files to modify:

**`src/components/customers/MultiSelectFilter.tsx`**
- Add a new prop `stringValues?: string[]` as an alternative to `values: number[]`, or make `values` accept `(number | string)[]`. Simplest: make `values` type `(number | string)[]` and render accordingly.

**`src/pages/MyCustomers.tsx`** (agent/default view)
- Add `iurUnitFilter` state (`string[]`)
- Compute unique IUR unit values from customers
- Add `<MultiSelectFilter label="IUR Unit" ...>` next to existing filters
- Apply filter in the `useEffect` filter pipeline

**`src/components/customers/AssignedCustomersTab.tsx`** (TL assigned tab)
- Same: add `iurUnitFilter` state, compute unique values, add filter component, apply in filter pipeline

**`src/components/customers/TeamCustomersTab.tsx`** (TL team tab)
- Same pattern

## 2. Team Leader visibility into team's open IUR slots

Currently `IntensiveUnitReview` only loads slots for `user.id`. For team leaders, it should also show all team members' slots.

### File to modify:

**`src/pages/IntensiveUnitReview.tsx`**
- Import `useAuth` role, detect if user is `team_leader` (or admin/BLM)
- Add a "Team Slots" tab/toggle using Tabs component
- For "My Slots" tab: keep existing query (`.eq('user_id', user.id)`)
- For "Team Slots" tab: fetch team member IDs via `supabase.rpc('get_team_member_ids', { _team_id })` using the user's `profile.team_id`, then query `iur_slots` with `.in('user_id', memberIds)`
- Join with `profiles` to show the agent name on each slot card
- Team slots are read-only (no add/delete buttons for team view)

### No database changes needed
- Existing RLS policies already allow TLs to read all slots (the "Admins can manage all slots" policy covers TL)
- `get_team_member_ids` RPC already exists

