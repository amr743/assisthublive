

# Fix: Use "LP Name" column for Referral Follow-Up Bank attribution

## Root Cause
The Excel file has two agent columns: **"LP Name"** (the agent who owns the referral lead) and **"Current CC Name"** (the CC handling the referred student). The importer currently uses "Current CC Name" to attribute follow-up bank entries, but the user wants **"LP Name"** — the agent responsible for the referral.

Additionally, "LP Name" values in the Excel are merged cells — only the first row in a group has the value, subsequent rows are empty. The parser needs to **forward-fill** the LP Name.

## Changes

### `src/components/sharepoint/ReferralImporter.tsx`

1. **Add `lp_name` field** to the `ReferralRecord` interface

2. **Parse "LP Name" column** in `parseReferralData()` — add lookup keys: `'lpname'`, `'lp_name'`, `'LP Name'`

3. **Forward-fill LP Name** after parsing: iterate rows sequentially; if `lp_name` is empty, inherit from previous row (handles merged cells)

4. **Use `lp_name` instead of `cc_name`** in Phase 2 (follow-up bank insertion):
   - Collect unique LP names instead of CC names
   - Look up `lp_name` → `user_id` via `profiles.crm_name`
   - Set `submitted_by` from LP Name match
   - Set `submitted_by_crm_name` to the LP Name value

5. **Update preview UI** to show LP Name badge alongside CC Name

### No other file changes needed
The `ReferralFollowUpBank.tsx` component already displays entries by `submitted_by_crm_name` and filters by role — no changes needed there.

