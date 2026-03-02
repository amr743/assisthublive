

## Rename Stat Cards on My Customers Page

Replace the current 5 stat cards with the 4 requested titles.

### Current Cards (5)
1. Total Customers
2. Zero Pool
3. Pool 1-7
4. Pool 8+
5. Incomplete

### New Cards (4)
1. **Total Customers** -- keeps current total count
2. **Fixed Schedule** -- shows count of customers that have a follow-up plan/schedule set
3. **IUR** -- shows count of customers in Pool 1-7 range (interim usage rate)
4. **Zero Pool** -- shows count of customers with zero class consumption

### Changes

**File: `src/pages/MyCustomers.tsx`**
- Change the grid from `sm:grid-cols-5` to `sm:grid-cols-4`
- Card 1: "Total Customers" (unchanged)
- Card 2: "Fixed Schedule" -- counts customers where `follow_up_plan` is set
- Card 3: "IUR" -- counts customers with class consumption between 1-7
- Card 4: "Zero Pool" -- counts customers with zero consumption
- Remove the "Pool 8+" and "Incomplete" cards
- Remove the `incompleteCount` variable and related "Show incomplete" button logic

