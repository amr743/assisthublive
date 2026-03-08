

# Plan: Add IUR Booking Status from Import to My Customers

## Summary
Extract the `overall_booking_status` column (column F) from the IUR report sheet "明细表_海外IUR_New" (Page 2) during import, store it on each customer record, and display it in the My Customers table when the IUR filter card is active.

## Database Change

Add a new column `iur_booking_status` to the `customers` table:

```sql
ALTER TABLE public.customers 
ADD COLUMN iur_booking_status TEXT DEFAULT NULL;
```

No RLS changes needed -- existing policies on `customers` already cover this.

## IUR Importer Update (`src/components/sharepoint/IURImporter.tsx`)

1. Add `iur_booking_status` to the `IURRecord` interface (alongside `student_id` and `iur_unit`).
2. Update `parseIURData` to extract `overall_booking_status` using `findValue` with keys like `overallbookingstatus`, `overall_booking_status`.
3. Update the import loop to write `iur_booking_status` alongside `iur_unit` in the `.update()` call.
4. Update preview to show the booking status badge per record.

## My Customers Page Update (`src/pages/MyCustomers.tsx`)

1. Add `iur_booking_status` to the `CustomerRow` interface and the Supabase `.select()` query.
2. Add a new "Booking Status" column in the table, visible for all rows (shows data when available, "—" otherwise). This column is especially useful when the IUR card filter is active.
3. Display the status as a color-coded badge:
   - **opening** -- blue
   - **attended** -- green
   - **cancelled** -- red
   - **student absent** -- amber

## Files Modified
- **Migration**: New migration adding `iur_booking_status` column to `customers`
- `src/components/sharepoint/IURImporter.tsx` -- parse + import the new field
- `src/pages/MyCustomers.tsx` -- fetch + display the new column

