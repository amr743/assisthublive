

# Plan: Full Replacement Import with Auto Customer Profile Cleanup

## Problem
When a new leads file is imported, old leads are deleted from `leads_database` but their corresponding customer profiles in `customers` remain visible in "My Customers". Users expect to see only customers from the latest imported file, with existing profile data (freeze months, remarks, follow-up plans) preserved for student IDs that appear in both old and new files.

## Current Behavior
1. Leads are upserted (matched by `student_id`) — keeps existing leads updated
2. Stale leads (not in new file) are deleted from `leads_database`
3. Customer profiles for stale leads are NOT removed — they continue showing in My Customers

## Solution
Modify `LeadsImporter.tsx` to add a **Phase 2.5** after stale lead cleanup: delete customer profiles whose `student_id` is not present in the new file. This ensures:
- Customers matching student_ids in both files keep all profile data (freeze, remarks, follow-up)
- Customers only in the old file are removed
- The `sync_lead_to_customer` trigger automatically creates new profiles for any new student_ids

### Changes to `src/components/sharepoint/LeadsImporter.tsx`

After the existing stale leads cleanup (Phase 2, lines 434-468), add:

```typescript
// Phase 2.5: Remove orphan customer profiles not in the new file
setProgressLabel('Cleaning up orphan customer profiles...');
try {
  // Fetch all customer student_ids in batches
  let allCustomerStudentIds: { id: string; student_id: string }[] = [];
  let cFrom = 0;
  while (true) {
    const { data: page } = await supabase
      .from('customers')
      .select('id, student_id')
      .not('student_id', 'is', null)
      .range(cFrom, cFrom + 999);
    if (!page || page.length === 0) break;
    allCustomerStudentIds.push(...page.map((r: any) => ({ id: r.id, student_id: r.student_id })));
    if (page.length < 1000) break;
    cFrom += 1000;
  }

  const orphanIds = allCustomerStudentIds
    .filter(c => c.student_id && !uploadedStudentIds.has(c.student_id))
    .map(c => c.id);

  // Delete orphan customers in batches
  for (let i = 0; i < orphanIds.length; i += 100) {
    const batch = orphanIds.slice(i, i + 100);
    await supabase.from('customers').delete().in('id', batch);
  }
  importResult.removed += orphanIds.length; // Add to removed count
} catch (err: any) {
  console.error('Orphan customer cleanup failed:', err.message);
}
```

Also update the result card UI to clarify "Removed" means both stale leads and orphan profiles were cleaned up, and add a separate counter `profilesRemoved` to the `ImportResult` interface for clarity.

### Files Modified
- `src/components/sharepoint/LeadsImporter.tsx` — add orphan customer cleanup phase after stale lead removal

