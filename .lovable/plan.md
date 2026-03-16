

# Plan: Support Both Leads File Formats with CC Rotation and TL Leads

## Problem

Two different Excel files are imported:

1. **class_consumption_leads.xlsx** — compact format with columns: `ID`, `Cards (on system)`, `Pre booked`, `Total cards now`, `CC This Month`, `CM`, `CM Team`
2. **leads_databse_adults2-5.xlsx** — full format with columns: `Student ID`, LP employee, `Class consumption last month`, `Class consumption this month`, `Registration Date`, etc.

The current importer doesn't recognize the CC leads file's column names (`CC This Month`, `CM`, `Total cards now`). Additionally, when the CC file is imported (which lacks a "last month" column), the system should rotate the existing current consumption to "last month" before writing the new values. The TL with CRM name `EGLP-amrwael` also has leads in the full file that should be assigned to them.

## Changes

### 1. Expand column matching in `parseExcelData` (LeadsImporter.tsx)

Add these header aliases:

- **student_id**: add `'ID'` (already matches via `'id'`)
- **cm_name**: add `'CM'` as a direct match candidate
- **class_consumption_this_month**: add `'CC This Month'`, `'ccthismonth'`
- **class_consumption_total**: add `'Total cards now'`, `'totalcardsnow'`
- **team_name**: add `'CM Team'`, `'cmteam'`
- **KNOWN_FIELD_PATTERNS**: add `'ccthismonth'`, `'cm'`, `'totalcardsnow'`

### 2. Auto-detect file format and rotate consumption

After parsing, detect if the file is a "CC leads" format (has `CC This Month` column but NO `Class consumption last month` column):

- **If CC-only file**: Before import, batch-fetch existing `class_consumption_this_month` from `leads_database` for all student IDs in the file. Set each record's `class_consumption_last_month` to the previously stored `class_consumption_this_month` value.
- **If full file**: Use both columns as-is (current behavior).

This ensures consumption history is preserved when importing the compact CC file.

### 3. Update customer sync phase

The Phase 1b customer sync already updates `class_consumption_pct` and `class_consumption_last_month`. No changes needed here — the rotated values from step 2 will flow through naturally.

### 4. TL leads assignment

The `sync_lead_to_customer` database trigger already matches `cm_name` → `profiles.crm_name`. Leads with `CM = EGLP-amrwael` will be assigned to the TL if their profile has `crm_name = 'EGLP-amrwael'`. No code change needed — this is handled by the existing trigger. If the TL's profile doesn't have this CRM name set, it needs to be updated in the Role Overview / Team Profile section.

## File changed

- `src/components/sharepoint/LeadsImporter.tsx`

No database migrations needed — all columns and the trigger already exist.

