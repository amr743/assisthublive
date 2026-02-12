

## Fix: "Could not find the 'potential' column of 'customers'" Error

### Problem
The `CustomerProfileForm` component tries to insert a `potential` field into the `customers` table, but this column does not exist in the database schema. The existing `customers` table has no `potential` column.

### Solution
Add the missing `potential` column to the `customers` table via a database migration.

### Technical Details

**Database Migration:**
- Add a new column `potential` of type `text` (nullable) to the `customers` table
- This aligns the database schema with what the form already expects (`class_consumption` or `referral` values)

```sql
ALTER TABLE public.customers
ADD COLUMN potential text;
```

**No frontend code changes needed** -- the `CustomerProfileForm` component already handles this field correctly with the right enum values. The fix is purely a database schema update.

