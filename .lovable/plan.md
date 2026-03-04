

## Plan: Multi-Select Filter Dropdowns for Consumption Columns

### What
Replace the single-select `<Select>` dropdowns for "Consumption" and "Consumption Last Month" with multi-select checkboxes using `DropdownMenu` + `DropdownMenuCheckboxItem`. Users can pick multiple values simultaneously, and the table filters to show rows matching any of the selected values.

### How

**Pattern**: Replace `<Select>` with `<DropdownMenu>` containing `<DropdownMenuCheckboxItem>` for each unique value. A "Select All" / "Clear" option resets the filter.

**State change**: `consumptionFilter` and `consumptionLastMonthFilter` change from `string` to `string[]` (empty array = all/no filter).

**Filter logic change**:
```typescript
// Before (single)
if (consumptionFilter !== 'all') {
  result = result.filter(c => (c.class_consumption_pct ?? -999) === Number(consumptionFilter));
}
// After (multi)
if (consumptionFilter.length > 0) {
  result = result.filter(c => consumptionFilter.includes(String(c.class_consumption_pct ?? -999)));
}
```

**UI**: A `<Button>` trigger showing "Consumption (N)" badge count when filters are active, opening a dropdown with checkboxes for each unique value.

### Files to Modify

| File | Change |
|------|--------|
| `src/pages/MyCustomers.tsx` | Replace 2 Select filters with multi-select DropdownMenu, update state types and filter logic |
| `src/components/customers/AssignedCustomersTab.tsx` | Same changes |
| `src/components/customers/TeamCustomersTab.tsx` | Same changes |

