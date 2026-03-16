

# Plan: Add Pool Logic and Last Month Consumption to CC Leads Importer

## Problem

The CC Leads importer (`CCLeadsImporter.tsx`) currently:
- Does NOT parse or store `registration_date` or `pool_category`
- Does NOT sync `pool_category`, `registration_date`, or `student_level` to the `customers` table
- Only syncs `class_consumption_pct` and `class_consumption_last_month` to customers

The full Leads importer syncs these additional fields. Both importers should produce the same customer-facing data so the My Customers page reflects pools and consumption correctly regardless of which file was imported.

## Changes

### File: `src/components/sharepoint/CCLeadsImporter.tsx`

**1. Expand `CCLeadRecord` interface** — add `registration_date`, `pool_category`, `student_name`, `student_level` fields.

**2. Expand `parseCCData` column matching** — add detection for:
- `registration_date` / `Registration Date` / `regdate` (with the same multi-format date parser from LeadsImporter)
- `student_name` / `Student Name` / `name`
- `student_level` / `Student level` / `level`
- Compute `pool_category` from `registration_date` using the same `computePool` logic

**3. Update Phase 2 upsert rows** — include `pool_category`, `registration_date`, `student_name`, `student_level` when available (skip nulls to avoid overwriting existing data).

**4. Update Phase 3 customer sync** — sync `pool_category`, `registration_date`, and `student_level` to the `customers` table (matching the full importer's Phase 1b logic at lines 399-407).

### Summary

This ensures that importing *either* file produces the same result on the My Customers page: correct pool badges, consumption this/last month, and registration data.

### Files changed
- `src/components/sharepoint/CCLeadsImporter.tsx`

No database changes needed.

