

## Plan: Fix Customer Profile Creation & Consumption Last Month Display

### Issues Found

1. **Customer name defaults to "Student {id}"** — should default to "Unknown"
2. **"Consumption Last Month" column is blank for non-admin users** — `MyCustomers.tsx` queries `leads_database` directly, but RLS only allows admin access. Agents/TLs get empty results.
3. **Profiles created with admin as owner** when CRM name doesn't match — agents can't see these profiles due to RLS (`created_by = auth.uid()`)

### Solution

**1. LeadsImporter.tsx** — Change default customer name from `Student ${id}` to `Unknown`

**2. Store "class consumption last month" on the `customers` table itself** — instead of trying to enrich at query time from `leads_database` (which non-admins can't access):
- Add a new column `class_consumption_last_month` to the `customers` table
- During import Phase 2, populate this column alongside `class_consumption_pct`
- This way all users see the value without needing `leads_database` access

**3. MyCustomers.tsx & TeamCustomersTab.tsx** — Remove the `leads_database` enrichment query; read `class_consumption_last_month` directly from the `customers` select

**4. LeadsImporter.tsx Phase 2** — Also parse and store the "Class consumption last month" column from the Excel file into the new `customers.class_consumption_last_month` column

### Database Migration

```sql
ALTER TABLE public.customers 
ADD COLUMN IF NOT EXISTS class_consumption_last_month numeric;
```

### Files to Change

| File | Change |
|------|--------|
| **Migration** | Add `class_consumption_last_month` column to `customers` |
| `src/components/sharepoint/LeadsImporter.tsx` | (1) Default name to "Unknown" instead of "Student {id}". (2) Parse "Class consumption last month" from Excel. (3) Write `class_consumption_last_month` to `customers` during Phase 2. |
| `src/pages/MyCustomers.tsx` | Remove `leads_database` enrichment query; include `class_consumption_last_month` in the `customers` select |
| `src/components/customers/TeamCustomersTab.tsx` | Same: remove `leads_database` enrichment for consumption; read from `customers` directly |

### LeadsImporter Excel Parsing

Add "Class consumption last month" as a separate parsed field:

```typescript
class_consumption_last_month: parseFloat(findValue(row, [
  'classconsumptionlastmonth',
  'class_consumption_last_month', 
  'Class consumption last month',
]) || '0') || 0,
```

Then in Phase 2, include it in both insert and update payloads for `customers`.

