

## Plan: Fix Registration Date to Reflect Excel Source Data

### Problem
All `registration_date` values in both `leads_database` and `customers` tables are currently set to `2026-03-05` (the date the backfill migration ran). The actual registration dates from the Excel file were never captured because the column didn't exist during the original import. The backfill incorrectly used `created_at` as a fallback.

### Root Cause
The migration `20260305174834` ran `UPDATE leads_database SET registration_date = created_at::date WHERE registration_date IS NULL`, which overwrote all rows with the profile creation date instead of the real registration date from the Excel file.

### Solution

**1. Database: Clear the bad backfill data** (SQL migration)
- Set `registration_date` to `NULL` on all `leads_database` and `customers` rows where the date equals the backfill date, so the next import can populate it correctly from the Excel file.

```sql
UPDATE leads_database SET registration_date = NULL WHERE registration_date = '2026-03-05';
UPDATE leads_database SET registration_date = NULL WHERE registration_date = '2026-03-04';
UPDATE customers SET registration_date = NULL WHERE registration_date = '2026-03-05';
UPDATE customers SET registration_date = NULL WHERE registration_date = '2026-03-04';
UPDATE customers SET pool_category = NULL WHERE pool_category IS NOT NULL;
```

**2. Code: The parsing logic is already correct**
- `LeadsImporter.tsx` lines 140-158 already parse the "Registration Date" column from Excel with DD-MM-YYYY support
- Lines 323 and 345 already upsert `registration_date` to both `leads_database` and `customers`
- No code changes needed

**3. After deployment: Re-import the leads Excel file**
- The admin must re-import the leads Excel file from the SharePoint Database page
- This time the parser will correctly extract the Registration Date column values and store them
- The My Customers page will then show the actual dates from the Excel file

### Files to modify
| File | Change |
|------|--------|
| New SQL migration | Clear bad backfilled registration dates to NULL |

No frontend code changes needed — the display logic and parsing are already correct. The issue is purely a data problem from the previous backfill.

