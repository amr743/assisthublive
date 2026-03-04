

## Plan: Add Consumption & Consumption Last Month Filter Dropdowns

### What
Add two new Select filter dropdowns — one for "Consumption" (class_consumption_pct) and one for "Consumption Last Month" (class_consumption_last_month) — to all three customer views: `MyCustomers.tsx` (non-TL view), `AssignedCustomersTab.tsx`, and `TeamCustomersTab.tsx`. Users can select a specific numeric value from the dropdown to filter the table. A "Clear" option resets the filter.

### How

**All three files** get the same pattern:

1. **Add two new state variables**: `consumptionFilter` and `consumptionLastMonthFilter` (both `string`, default `'all'`).

2. **Build dynamic dropdown options** from the unique values present in the data. For example, extract all distinct `class_consumption_pct` values from the loaded records, sort them, and render as `<SelectItem>` options.

3. **Add two `<Select>` dropdowns** next to the existing search/pool filter bar:
   - "Consumption" — lists unique values of `class_consumption_pct`
   - "Consumption Last Month" — lists unique values of `class_consumption_last_month`

4. **Apply filters in the useEffect** that computes `filtered`/`filteredCustomers`: if the filter is not `'all'`, only keep rows where the field matches the selected numeric value.

5. **Include filters in the useEffect dependency array**.

### Files to Modify

| File | Change |
|------|--------|
| `src/pages/MyCustomers.tsx` | Add 2 filter states, 2 Select dropdowns in filter bar, apply in filtering useEffect |
| `src/components/customers/AssignedCustomersTab.tsx` | Same pattern — 2 filter states, 2 Select dropdowns, apply in filtering useEffect |
| `src/components/customers/TeamCustomersTab.tsx` | Same pattern — 2 filter states, 2 Select dropdowns, apply in filtering useEffect |

