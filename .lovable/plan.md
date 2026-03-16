

# Plan: Separate Import Section for Class Consumption Leads File

## Problem

Currently there's a single "Leads Database" importer that handles both file formats. The full-replacement strategy (which deletes leads not in the uploaded file) means importing the compact CC leads file would wipe out all leads not present in that file. The two files serve different purposes:

1. **Leads Database (full file)** — complete lead roster with all fields, uses full-replacement strategy
2. **Class Consumption Leads (CC file)** — lightweight update with only CC This Month, CM, and Team; should **update-only** without deleting leads

## Changes

### 1. Create `CCLeadsImporter.tsx` component
**File: `src/components/sharepoint/CCLeadsImporter.tsx`**

A new importer component specifically for the CC leads file that:
- Reuses the same `parseExcelData` parsing logic (extracted or duplicated)
- **Does NOT delete** stale leads or orphan customers (update-only mode)
- Rotates existing `class_consumption_this_month` → `class_consumption_last_month` before writing new values
- Upserts into `leads_database` with only: `student_id`, `cm_name`, `team_name`, `class_consumption_this_month`, `class_consumption_last_month`, `class_consumption_total`
- Syncs updated consumption values to `customers` table
- Has its own UI card with appropriate description ("Update class consumption from the monthly CC report")
- Shows preview with CC-specific columns (ID, CM, CC This Month, rotated Last Month)

### 2. Update `LeadsImporter.tsx`
- Remove the CC-only detection and rotation logic (Phase 0) since that's now handled by the dedicated importer
- Keep as the full-replacement importer for the complete leads database file

### 3. Add new tab in SharePoint import section
**File: `src/pages/SharePointDatabase.tsx`**

Add a "CC Leads Update" tab between "Leads Database" and "IUR Report":
```
<TabsTrigger value="cc-leads">CC Leads Update</TabsTrigger>
<TabsContent value="cc-leads">
  <CCLeadsImporter />
</TabsContent>
```

## Key difference between the two importers

| Feature | Leads Database | CC Leads Update |
|---|---|---|
| File format | Full (15+ columns) | Compact (7 columns) |
| Strategy | Full replacement | Update only |
| Deletes stale leads | Yes | No |
| Deletes orphan profiles | Yes | No |
| Rotates CC last month | No | Yes |
| Creates new leads | Yes | Yes (upsert) |

## Files changed
- `src/components/sharepoint/CCLeadsImporter.tsx` (new)
- `src/components/sharepoint/LeadsImporter.tsx` (remove CC rotation logic)
- `src/pages/SharePointDatabase.tsx` (add new tab)

No database changes needed.

