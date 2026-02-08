

# Fix: Lead Upload Parses 0 + No Live Updating

## Root Cause

The **primary reason** for "Parsed 0 leads" is that **PapaParse cannot read XLSX files**. PapaParse only handles CSV/TSV formats. When a `.xlsx` file is uploaded, PapaParse silently returns 0 rows because it receives binary data it cannot parse.

The project has no XLSX parsing library installed. The same bug also affects the Metrics Excel Importer.

Secondary issues:
- The `customers` table is not in the realtime publication, so no live updates reach `My Customers`
- No error diagnostics are shown when parsing fails (just "Parsed 0 leads")
- CSV delimiter detection is not handled (semicolons, tabs)
- BOM characters in CSV files are not stripped

## What Will Change

After this fix:
- XLSX files will be properly parsed using the SheetJS library
- CSV files will have automatic delimiter detection and BOM stripping
- When parsing returns 0 rows, a clear error message will show what headers were found and what's missing
- A preview table will appear after parsing, showing the first 10 rows with detected columns
- After a successful import, the My Customers page will automatically refresh without needing a manual reload
- Import diagnostics (file name, row count, headers, errors) will be logged to the `data_flow_logs` table

## Technical Details

### 1. Install `xlsx` (SheetJS) Library

Add the `xlsx` npm package for native Excel file parsing. This is the industry standard library for reading `.xlsx` and `.xls` files in JavaScript.

### 2. Rewrite File Parsing in LeadsImporter

**File: `src/components/sharepoint/LeadsImporter.tsx`**

Replace the single PapaParse call with a two-path approach:

- **For XLSX/XLS files**: Use SheetJS (`XLSX.read()`) to convert the binary file into a JSON array, then pass that array to `parseExcelData()`
- **For CSV files**: Continue using PapaParse but add:
  - BOM stripping (`transformHeader` to remove `\uFEFF`)
  - Auto-delimiter detection (PapaParse already supports this when no delimiter is specified -- currently not an issue but will be explicitly enabled)
  - `skipEmptyLines: 'greedy'` to skip rows that are entirely whitespace

Add a diagnostic section that shows:
- Detected file type (CSV vs XLSX)
- Raw headers found in the file (before normalization)
- Number of data rows detected
- If 0 rows: explicit error explaining which required column (`Student ID`) was not found, along with the actual headers found

### 3. Apply Same Fix to MetricsExcelImporter

**File: `src/hooks/useMetricsImport.ts`**

Apply the same XLSX/CSV dual-parser approach so the Metrics Dashboard importer can also handle Excel files.

### 4. Add Realtime Subscription + Re-fetch to My Customers

**Database Migration**: Add `customers` table to the `supabase_realtime` publication.

**File: `src/pages/MyCustomers.tsx`**

Add a Supabase realtime channel subscription to the `customers` table. When any INSERT, UPDATE, or DELETE event occurs on records visible to the current user, call `fetchCustomers()` to refresh the list. This means:
- When admin uploads leads and customer profiles are auto-created, agents see new customers appear within seconds
- When an agent updates a customer profile, any supervisor viewing the same scope sees it update

### 5. Add Import Diagnostics Logging

**File: `src/components/sharepoint/LeadsImporter.tsx`**

After each import completes, insert a record into `data_flow_logs` with:
- `flow_name`: "leads_import"
- `source_endpoint`: file name
- `destination_table`: "leads_database"
- `records_count`: number of rows imported
- `status`: "completed" or "failed"
- `error_message`: any error details
- `processing_time_ms`: elapsed time

This provides admin-visible diagnostics in the existing Data Flows tab.

### 6. Show Clear Error When Parsing Returns 0

When `parseExcelData()` returns an empty array, instead of just showing a toast, render an inline error panel showing:
- "No valid leads detected in this file"
- "Headers found: Student ID, Class consumption this month, ..." (list the actual raw headers)
- "Required: A column matching 'Student ID' must be present"
- A "Download CSV Template" button that downloads a correctly-formatted CSV with the expected headers

## File Change Summary

| File | Change | Description |
|------|--------|-------------|
| `package.json` | Add dependency | Install `xlsx` (SheetJS) library |
| `src/components/sharepoint/LeadsImporter.tsx` | Major rewrite | Dual XLSX/CSV parsing, error diagnostics panel, template download, import logging |
| `src/hooks/useMetricsImport.ts` | Enhancement | Add XLSX support via SheetJS alongside existing PapaParse |
| `src/pages/MyCustomers.tsx` | Enhancement | Add Supabase realtime subscription for live refresh |
| SQL Migration | Database | Add `customers` to `supabase_realtime` publication |

## Data Flow After Fix

```text
Admin selects file (.xlsx or .csv)
  |
  v
File type detected
  |
  +-- XLSX/XLS --> SheetJS reads binary, converts to JSON array
  +-- CSV ------> PapaParse with BOM strip + auto-delimiter
  |
  v
parseExcelData(jsonArray) normalizes headers, extracts fields
  |
  +-- 0 rows? --> Show error panel with raw headers found
  +-- N rows? --> Show preview (first 10), enable Import button
  |
  v
Admin clicks "Import All Leads"
  |
  v
Phase 1: Upsert to leads_database (batched)
Phase 2: Match CRM names to profiles, create/update customers
Phase 3: Log to data_flow_logs
  |
  v
Supabase Realtime broadcasts customer changes
  |
  v
Agent's MyCustomers.tsx receives event --> fetchCustomers() re-fires
```

