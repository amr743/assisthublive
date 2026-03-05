

## Plan: Add "Zero Pool" Stat Card to My Customers

Add a clickable stat card that shows the count of customers with `class_consumption_pct = 0`, consistent with the existing card filter pattern (Total, No Fixed Schedule, IUR, Freeze).

### Changes

**`src/pages/MyCustomers.tsx`**
- Add a new "Zero Pool" stat card in the stats grid (change from `sm:grid-cols-5` to accommodate 5 cards — already 4 cards plus Total = 5, so this becomes 6: update to `sm:grid-cols-6` or keep 5 with wrapping)
- Card shows count of customers where `class_consumption_pct === 0`
- Clicking toggles `cardFilter` to `'zero_pool'`
- Add filter logic: when `cardFilter === 'zero_pool'`, filter to `c.class_consumption_pct === 0`

**`src/components/customers/AssignedCustomersTab.tsx`** and **`src/components/customers/TeamCustomersTab.tsx`**
- Mirror the same "Zero Pool" card and filter logic for Team Leader views

