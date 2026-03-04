

## Plan: Add "Last Month Consumption" Column to AssignedCustomersTab

### What Changes
One file: `src/components/customers/AssignedCustomersTab.tsx`

1. **Add `class_consumption_last_month` to the `LeadRow` interface** — the column already exists in `leads_database` and is returned by the `get_leads_by_cm_name` RPC, it just needs to be typed in the interface.

2. **Add a new table column header** "Consumption (Last Month)" between "Consumption (Month)" and "Consumption (Total)" with sortable click handler.

3. **Add the corresponding table cell** displaying `lead.class_consumption_last_month ?? '—'`.

### No Database Changes Needed
The `class_consumption_last_month` column was already added to `leads_database` in the previous migration. The RPC returns `SETOF leads_database` so the data is already available.

### End-to-End Testing
After implementation, the flow should be verified:
- Admin imports leads via SharePoint Database → Import Data → Leads tab
- The database trigger auto-creates customer profiles
- Team leader (EGLP-AmrWael) sees assigned customers with both current and last month consumption columns

