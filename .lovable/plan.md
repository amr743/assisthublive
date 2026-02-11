
# Add Potential, Fixed/Unfixed, and Last Remark Hover to Customer Profiles

## Overview

This plan adds three features to the customer profile system:
1. A **"Potential"** dropdown field (Class Consumption or Referral) on customer creation and profile card
2. A **"Fixed/Unfixed"** status from the leads database, shown on the customer profile and My Customers table
3. A **hover popup on "Last Updated"** in the My Customers table that shows the most recent remark added to that account

## Database Changes

### 1. Add `potential` column to `customers` table

```sql
ALTER TABLE public.customers
  ADD COLUMN potential text DEFAULT NULL;
```

Allowed values: `'class_consumption'` or `'referral'` (enforced in the UI, stored as text).

### 2. Add `fixed_status` column to `leads_database` table

```sql
ALTER TABLE public.leads_database
  ADD COLUMN fixed_status text DEFAULT NULL;
```

This stores `'fixed'` or `'unfixed'` per lead, imported from the Excel file.

### 3. Update `search_lead_by_student_id` RPC

Add `fixed_status` to the returned columns so the customer profile and search can display it:

```sql
CREATE OR REPLACE FUNCTION public.search_lead_by_student_id(_student_id text)
RETURNS TABLE(..., fixed_status text)
```

## Frontend Changes

### A. Customer Profile Form (`CustomerProfileForm.tsx`)

Add a new **"Potential"** dropdown field in the creation form between the Goal section and Behavior Remark:
- Label: "Potential"
- Options: "Class Consumption", "Referral"
- Saved as `potential` column on the `customers` table

### B. Customer Profile Card (`CustomerProfileCard.tsx`)

1. **Show "Potential"** as a new info row (with a TrendingUp icon) below the Goal section, displaying "Class Consumption" or "Referral" or "Not set"
2. **Show "Fixed/Unfixed" status** from the leads database:
   - On mount, fetch the lead record via `search_lead_by_student_id` using the customer's `student_id`
   - Display a badge: green "Fixed" or orange "Unfixed" or gray "N/A"
   - Shown next to or below the Student Level/Consumption grid

### C. My Customers Table (`MyCustomers.tsx`)

1. **Add "Potential" column** to the table between "Follow-up" and "Last Updated"
2. **Hover on "Last Updated"** cell shows a `HoverCard` popup containing:
   - The most recent remark text from `customer_remarks` for that customer
   - The remark date
   - If no remarks exist, shows "No remarks yet"
   - Data is fetched on hover (lazy-loaded) to avoid bulk queries
3. **Add "Fixed/Unfixed" column** to the table:
   - Fetched in bulk via a new approach: after loading customers, batch-fetch lead records for all student IDs using a server-side function or individual lookups
   - Display as a small badge in the table

### D. Leads Importer (`LeadsImporter.tsx`)

Update `parseExcelData` to also extract a "fixed/unfixed" column from the Excel file:
- Look for column names like "fixed", "unfixed", "fixed/unfixed", "fixstatus", "fix_status"
- Map to `fixed_status` field
- Include in the upsert to `leads_database`

### E. Customer Type Update (`CustomerSearch.tsx`)

Add `potential` to the `Customer` interface.

## File Change Summary

| File | Action | Description |
|------|--------|-------------|
| SQL Migration | New | Add `potential` to `customers`, `fixed_status` to `leads_database`, update RPC |
| `src/components/live-call/CustomerSearch.tsx` | Edit | Add `potential` to `Customer` interface |
| `src/components/live-call/CustomerProfileForm.tsx` | Edit | Add "Potential" dropdown field |
| `src/components/live-call/CustomerProfileCard.tsx` | Edit | Show Potential field and Fixed/Unfixed badge from leads DB |
| `src/pages/MyCustomers.tsx` | Edit | Add Potential column, Fixed/Unfixed column, HoverCard on Last Updated with latest remark |
| `src/components/sharepoint/LeadsImporter.tsx` | Edit | Parse and import `fixed_status` column from Excel |

## User Experience

- **Creating a customer**: The form now includes a "Potential" dropdown (Class Consumption / Referral)
- **Viewing a profile**: The profile card shows Potential type and a Fixed/Unfixed badge pulled from the leads database
- **My Customers table**: 
  - New "Potential" column shows the type
  - New "Status" column shows Fixed/Unfixed badge
  - Hovering over the "Last Updated" date shows a popup with the last remark text and date
- **Leads import**: The Excel importer now picks up the "Fixed/Unfixed" column and stores it in the leads database
