

# Link Leads Database Excel to Customer Profiles and My Customers

## Overview

When the admin uploads the daily Excel sheet, the system will:
1. Import all student records into the `leads_database` table
2. Match each student to a system user via the LP CRM name column
3. Auto-create customer profiles for students that don't have one yet (with placeholder data for name/age/phone)
4. Update existing customer profiles with fresh class consumption, student level, and pool category
5. Display all linked data on the Customer Profile page and My Customers tab

The agents will then see their assigned students appear automatically, with the data from the sheet already filled in. They only need to add the missing personal information (name, age, phone, behavior, follow-up plan).

## What Already Works

The `LeadsImporter` component already handles most of the import logic:
- Parses Excel/CSV files using PapaParse
- Maps LP employee name to CRM name in the profiles table
- Creates/updates customer profiles with `class_consumption_pct`, `student_level`, and `pool_category`

## What Needs to Be Fixed/Enhanced

### Problem 1: Pool Category Is Not in the Excel

The Excel sheet does not have a "pool category" column. Pool must be **calculated** from `Class consumption this month`:
- 0 classes = "Pool 0" (zero consumption)
- 1-7 classes = "Pool 1-7"
- 8+ classes = "Pool 8+"

The current code tries to find a `pool_category` column in the Excel and falls back to nothing.

**Fix**: Calculate pool category automatically from the consumption value during import.

### Problem 2: Column Name Matching Is Incomplete

The Excel header `The last (current) name of the LP employee assigned` does not match any of the current lookup keys in `parseExcelData()`. The key normalization strips underscores and spaces but the actual header is very long.

**Fix**: Add the exact normalized version of this header to the lookup keys for `cm_name`. Also add `Class consumption this month` normalization.

### Problem 3: CRM Name Case Sensitivity

The Excel uses `EGLP-amrwael` but the profile may have `EGLP-AmrWael`. The current code does case-insensitive matching on the CRM-to-userId map (`.toLowerCase()`), which is good. But need to verify the initial query also handles this.

**Fix**: Use `.ilike()` or lowercase comparison in the profiles query.

### Problem 4: Customer Profile Card Missing Fields

The `CustomerProfileCard` component does not display:
- Student Level
- Class Consumption
- Pool Category

**Fix**: Add these fields as visible data sections in the profile card.

### Problem 5: Customer Type Interface Missing Fields

The `Customer` TypeScript interface in `CustomerSearch.tsx` does not include `student_level`, `class_consumption_pct`, or `pool_category`.

**Fix**: Add these fields to the interface.

### Problem 6: Incomplete Profiles Need UI Indicator

When a profile is auto-created from the leads sheet, it has placeholder data (name = "Student {id}", age = 0, phone = "--"). Users need to see clearly that this profile needs completion.

**Fix**: Add a "Profile Incomplete" badge in `MyCustomers.tsx` and `CustomerProfileCard` when `age === 0` or `phone === '--'`.

## Technical Plan

### 1. Enhance LeadsImporter Column Parsing

**File: `src/components/sharepoint/LeadsImporter.tsx`**

Update `parseExcelData()`:
- Add more header variants for `cm_name`: include `thelast(current)nameofthelpemployeeassigned` and other normalized forms
- Add header variant for `classconsumptionthismonth`
- Calculate `pool_category` automatically from `class_consumption_this_month`:
  ```
  const consumption = parsed class_consumption_this_month;
  pool_category = consumption === 0 ? 'Pool 0' : consumption <= 7 ? 'Pool 1-7' : 'Pool 8+';
  ```
- Also store `class_consumption_total` from the "Total number of cards" column

### 2. Fix CRM Name Matching in Import

**File: `src/components/sharepoint/LeadsImporter.tsx`**

In `handleImport()`:
- Change the profiles query to use case-insensitive matching: fetch all profiles with `crm_name IS NOT NULL` and build the map with both original case and lowercase keys
- This ensures `EGLP-amrwael` matches `EGLP-AmrWael`

### 3. Update Customer Interface

**File: `src/components/live-call/CustomerSearch.tsx`**

Add to the `Customer` interface:
```
student_level: string | null;
class_consumption_pct: number | null;
pool_category: string | null;
```

### 4. Enhance CustomerProfileCard with Sheet Data

**File: `src/components/live-call/CustomerProfileCard.tsx`**

Add new data sections between the basic info and follow-up plan:
- **Student Level**: Shows the level from the leads sheet (e.g., "3", "4", "-99")
- **Class Consumption**: Shows the number of classes this month
- **Pool Category**: Shows the calculated pool badge (Zero Pool / Pool 1-7 / Pool 8+)
- **Profile Incomplete indicator**: A warning banner at the top when `age === 0` or `phone === '--'` or `name` starts with "Student"

### 5. Add Incomplete Profile Badge to My Customers

**File: `src/pages/MyCustomers.tsx`**

- Add a new stat card: "Incomplete Profiles" showing count of customers with age=0 or phone='--'
- Add a visual indicator (orange dot or badge) on rows with incomplete profiles
- Add a filter option: "Incomplete" to quickly find profiles that need to be filled in

### 6. Enhance Customer Profile Page with Level/Pool Data

**File: `src/pages/CustomerProfile.tsx`**

The customer data is already loaded from Supabase via `select('*')`, so no query changes needed. The `CustomerProfileCard` enhancement (step 4) will automatically show the new fields.

## File Change Summary

| File | Change Type | Description |
|------|-------------|-------------|
| `src/components/sharepoint/LeadsImporter.tsx` | Enhancement | Fix column header matching, auto-calculate pool category, improve CRM name matching |
| `src/components/live-call/CustomerSearch.tsx` | Minor | Add `student_level`, `class_consumption_pct`, `pool_category` to Customer interface |
| `src/components/live-call/CustomerProfileCard.tsx` | Enhancement | Display student level, class consumption, pool badge, and incomplete profile warning |
| `src/pages/MyCustomers.tsx` | Enhancement | Add "Incomplete Profiles" stat card, filter option, and row indicator |

### No Database Changes Needed

The `customers` table already has `student_level`, `class_consumption_pct`, and `pool_category` columns. The `leads_database` table already has all required columns. No migration is needed.

### Data Flow After Admin Upload

```text
Admin uploads Excel in SharePoint Database > Import Data tab
  |
  v
LeadsImporter parses Excel headers
  - Maps "Student ID" -> student_id
  - Maps "The last (current) name of the LP employee assigned" -> cm_name
  - Maps "Class consumption this month" -> class_consumption_this_month
  - Maps "Student level" -> student_level
  - Maps "Total number of cards" -> class_consumption_total
  - Calculates pool_category from consumption value
  |
  v
Phase 1: Upsert all rows into leads_database (by student_id)
  |
  v
Phase 2: Match cm_name to profiles.crm_name (case-insensitive)
  - For each matched lead:
    - If customer profile exists (by student_id + created_by):
        UPDATE student_level, class_consumption_pct, pool_category
    - If no customer profile exists:
        INSERT new customer with:
          student_id, name="Student {id}", age=0, phone="--"
          student_level, class_consumption_pct, pool_category
          created_by = matched user_id
  |
  v
Agent opens My Customers tab
  - Sees all assigned students (created_by = their user_id)
  - Incomplete profiles flagged for completion
  - Level, consumption, and pool data pre-filled from sheet
  |
  v
Agent opens a customer profile
  - Sees student level, class consumption, pool badge
  - Completes missing data (name, age, phone, behavior, follow-up)
```
