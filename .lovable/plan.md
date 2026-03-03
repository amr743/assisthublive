

# Make Stat Cards Clickable Filters on My Customers Page

## Changes in `src/pages/MyCustomers.tsx`

### 1. Add `cardFilter` state
```ts
const [cardFilter, setCardFilter] = useState<string | null>(null);
```
Toggle handler: clicking the same card again clears the filter.

### 2. Fix stat card counts to match requirements
- **Total Customers**: `customers.length` -- clicking clears all card filters
- **Fixed Schedule**: count where `has_fixed_schedule !== true` (no fixed schedule) -- clicking filters to those
- **IUR**: count where `iur_unit` is not null/empty -- clicking filters to those with IUR units
- **Zero Pool**: count where `class_consumption_pct === 0` -- clicking filters to those
- **Freeze**: count where current month is in `freeze_months` -- clicking filters to those

### 3. Update filter `useEffect` (lines 136-172)
Add `cardFilter` to dependencies. Before search/pool filtering, apply card filter:
- `'no_fixed_schedule'` → `!c.has_fixed_schedule`
- `'iur'` → `c.iur_unit != null && c.iur_unit !== ''`
- `'zero_pool'` → `(c.class_consumption_pct ?? -1) === 0`
- `'freeze'` → `(c.freeze_months || []).includes(currentMonth)`

### 4. Make cards clickable with active highlight
Each card gets `onClick` + `cursor-pointer` + `ring-2 ring-primary` when active. "Total Customers" clears filter.

### Files Modified
| File | Change |
|------|--------|
| `src/pages/MyCustomers.tsx` | Add cardFilter state, toggle handler, fix counts, make cards clickable with visual active state, update filter logic |

No database changes needed.

