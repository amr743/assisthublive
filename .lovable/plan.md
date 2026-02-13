

## Daily Leads Database Refresh with Stale Record Cleanup

### What Changes
When you upload a new daily leads file, the system will:
1. **Update** all existing leads that match by Student ID (already works)
2. **Insert** new leads not previously in the system (already works)
3. **Delete** leads from the old upload that are NOT in the new file -- automatically cleaning up stale data
4. **Preserve customer profile links** -- customer profiles linked via Student ID remain intact; only the raw `leads_database` rows are removed, not the `customers` records

### How It Works

After the import finishes upserting all new leads:
- The system collects all Student IDs from today's uploaded file
- It queries the `leads_database` for any records whose `student_id` is NOT in today's file
- Those stale records are deleted from `leads_database`
- Customer profiles (`customers` table) are NOT deleted -- they stay linked and accessible
- The import summary will show how many stale records were removed

### Technical Details

**File modified:** `src/components/sharepoint/LeadsImporter.tsx`

**New Phase added between Phase 2 (profile sync) and Phase 3 (logging):**

```text
Phase 2.5: Cleanup stale leads
  1. Collect all student_id values from the uploaded file into a Set
  2. Query leads_database for all existing student_ids
  3. Identify student_ids present in DB but NOT in today's file
  4. Delete those stale rows from leads_database in batches
  5. Track count of removed records in the import result
```

**ImportResult interface update:**
- Add `removed: number` field to track how many stale leads were cleaned up

**UI update:**
- Add a "Removed" counter (in blue) in the results grid showing how many old leads were cleaned up
- Update toast messages to include removal count

**No database migration needed** -- this is purely a frontend logic change using existing delete permissions on `leads_database`.

