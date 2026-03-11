

# Plan: Add Pool and CRM Name Filters to My Customers

## Changes

### 1. All three customer views — add Pool multi-select filter
Add a `MultiSelectFilter` for Pool category (M0, M1, UPGRADE, PERIOD) computed dynamically from `registration_date` using `computePoolCategory()`. Applied to:
- `src/pages/MyCustomers.tsx` (non-TL view)
- `src/components/customers/AssignedCustomersTab.tsx` (TL assigned tab)
- `src/components/customers/TeamCustomersTab.tsx` (TL team tab)

Each view will:
- Add `poolFilter` state as `string[]`
- Compute pool values from data using `computePoolCategory`
- Add `MultiSelectFilter` component with label "Pool" and values `['M0', 'M1', 'UPGRADE', 'PERIOD']`
- Filter results by matching `computePoolCategory(registration_date)` against selected values

### 2. Team Leader views only — add CRM Name (LP-Name) filter
In `TeamCustomersTab.tsx` (which already has `lp_name` data) and `AssignedCustomersTab.tsx`:
- Extract unique `lp_name` / `cm_name` values from loaded data
- Add a `MultiSelectFilter` with label "LP-Name" allowing team leaders to filter by agent
- Add `lpNameFilter` state and apply it in the filter pipeline

For `MyCustomers.tsx` (non-TL default view): no CRM filter needed since those users only see their own customers.

### Files Modified
- `src/pages/MyCustomers.tsx` — add Pool filter
- `src/components/customers/AssignedCustomersTab.tsx` — add Pool + CRM Name filters
- `src/components/customers/TeamCustomersTab.tsx` — add Pool + CRM Name filters

