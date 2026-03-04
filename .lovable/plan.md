

## Plan: Match AssignedCustomersTab Columns to MyCustomers + Add Age/Phone Editing

### 1. Redesign AssignedCustomersTab Table Columns

The current `AssignedCustomersTab` shows raw leads data columns (Pool Category, Follow-up Status, Consumption Total, Team, Last Contact, Import Date). It needs to match the screenshot reference and the `MyCustomers.tsx` table columns.

**File**: `src/components/customers/AssignedCustomersTab.tsx`

- Enrich data further from `customers` table: also fetch `follow_up_plan`, `follow_up_day`, `potential`, `updated_at`, `class_consumption_last_month` (from customers, not leads), `lp_name`
- Replace table columns to match this order:
  - Student ID, Name, LP-Name, Level, Consumption, Consumption Last Month, Pool, IUR Unit, Follow-up, Potential, Fixed Schedule, Last Updated
- Make rows clickable (navigate to `/customer/:id`) — requires fetching customer `id` alongside other enriched data
- Add row click with `navigate(`/customer/${customerMap[lead.student_id]?.id}`)` for profile access
- Display pool as badge, IUR unit as badge, follow-up as badge, potential as badge, fixed schedule as Yes/No badge — same rendering as `MyCustomers.tsx`

### 2. Add Age & Phone Inline Editing to CustomerProfileCard

**File**: `src/components/live-call/CustomerProfileCard.tsx`

- Add state variables: `isEditingAge`/`editAge` and `isEditingPhone`/`editPhone`
- Add save handlers: `handleSaveAge` and `handleSavePhone` using existing `saveField` pattern
- Replace the static age/phone display (line ~298-301) with inline-editable fields matching the existing name editing pattern (click edit icon, show input + save/cancel buttons)
- Age input: `type="number"`, Phone input: `type="tel"`

### Files Changed

| File | Change |
|------|--------|
| `src/components/customers/AssignedCustomersTab.tsx` | Replace table columns to match MyCustomers layout; enrich with customer data; make rows clickable |
| `src/components/live-call/CustomerProfileCard.tsx` | Add inline edit for age and phone fields |

