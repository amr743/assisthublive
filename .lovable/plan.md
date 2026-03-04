

## Plan: Add "Both" Option to Potential Dropdown

### What
Add a third option "Both" to the Potential dropdown in all places where it appears (profile card, profile form, and display formatters).

### Changes

| File | Change |
|------|--------|
| `src/components/live-call/CustomerProfileCard.tsx` | Add `<SelectItem value="both">Both</SelectItem>` after referral option (line ~497); update `formatPotential` to handle `'both'` |
| `src/components/live-call/CustomerProfileForm.tsx` | Add `'both'` to the zod enum (line 26); add `<SelectItem value="both">Both</SelectItem>` (line ~304) |
| `src/pages/MyCustomers.tsx` | Update `formatPotential` to return `'Both'` for `'both'` |
| `src/components/customers/AssignedCustomersTab.tsx` | Same `formatPotential` update |
| `src/components/customers/TeamCustomersTab.tsx` | Same `formatPotential` update |

All `formatPotential` functions become:
```typescript
const formatPotential = (p: string | null) => {
  if (!p) return '—';
  if (p === 'class_consumption') return 'Class Consumption';
  if (p === 'both') return 'Both';
  return 'Referral';
};
```

