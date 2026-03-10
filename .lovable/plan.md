

# Plan: Auto-populate Follow-Up Bank from Referral Import + Scoped Visibility

## What's happening

The referral report Excel (e.g., `CM转介绍明细看板`) contains rows with `Student ID` (referred student), `Referral Student ID` (referrer), and `Current CC Name` (the agent). When imported via `ReferralImporter`, referrer IDs not found in the `customers` table are currently just counted as "Not Found" and discarded. The user wants those records auto-inserted into the **Referral Follow-Up Bank** so agents can follow up.

Additionally, the Follow-Up Bank currently shows **all** entries to everyone. It should be scoped:
- **Agents** see only their own submitted entries
- **Team Leaders** see all entries from their team

## Changes

### 1. `src/components/sharepoint/ReferralImporter.tsx`

- Add `Current CC Name` to the parsed data model (`cc_name` field)
- After the main import loop, collect all "not found" referrer records with their `cc_name`
- Batch-lookup `cc_name` → `user_id` from `profiles`
- Insert not-found records into `referral_followup_bank` with:
  - `customer_phone` = referred Student ID (as identifier)
  - `customer_name` = referred student name
  - `student_id` = referred Student ID
  - `submitted_by` = matched user_id from CC Name
  - `submitted_by_crm_name` = CC Name
- Use upsert on `(student_id, submitted_by)` or `ignoreDuplicates` to avoid re-inserting on re-import
- Show count of follow-up bank entries created in the result summary

### 2. `src/components/dashboard/ReferralFollowUpBank.tsx`

- **Agent view**: Filter `fetchEntries` with `.eq('submitted_by', user.id)` for non-manager roles
- **Team Leader view**: Use `get_team_member_ids` RPC to get team member IDs, then filter with `.in('submitted_by', memberIds)`
- Add a toggle/tab for TLs: "My Entries" vs "Team Entries"
- Keep export scoped to visible entries

### 3. No database migration needed

The `referral_followup_bank` table already has all needed columns (`student_id`, `submitted_by`, `submitted_by_crm_name`). RLS already allows authenticated inserts where `submitted_by = auth.uid()`. For the importer (which runs as the logged-in admin/manager), inserts are allowed since the submitter is set to the matched user — but since RLS requires `submitted_by = auth.uid()`, we need to handle this: the import will set `submitted_by` to the current user (importer) and store the CC Name in `submitted_by_crm_name`, so entries are attributed to the importer but tagged with the agent's CRM name. Alternatively, we add a new RLS policy allowing managers to insert on behalf of others.

### 4. Database Migration (small)

- Add RLS policy: managers (TL+) can insert into `referral_followup_bank` for any `submitted_by` value
- This allows the importer (run by admin/TL) to create entries attributed to individual agents

### Files Modified
- `src/components/sharepoint/ReferralImporter.tsx` — parse CC Name, insert not-found into follow-up bank
- `src/components/dashboard/ReferralFollowUpBank.tsx` — scope visibility by role, add team toggle for TL
- Database migration — add manager insert policy

