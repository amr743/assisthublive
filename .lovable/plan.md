

## Plan: Auto-Create Customer Profiles on Leads Import + Fix Consumption Display

### Root Cause

**Problem 1 — Missing customer profiles**: The LeadsImporter's Phase 2 (profile sync) skips leads when:
- `cm_name` is empty (`if (!lead.cm_name) continue`)  
- `cm_name` doesn't match any user in `profiles` (`if (!userId) continue`)

This means leads assigned to agents whose CRM names don't exactly match (or are missing) never get customer profiles created. Agents see nothing in "My Customers."

**Problem 2 — Class consumption last month not showing**: Since customer profiles aren't created for unmatched leads, there's nothing to enrich with the consumption value from `leads_database`. The enrichment logic itself works correctly when profiles exist.

### Solution

**LeadsImporter Phase 2 changes** — Create customer profiles for ALL leads, not just CRM-matched ones:

1. First, try to match `cm_name` to a `profiles.crm_name` to get the `user_id` (existing logic)
2. **New**: If no CRM match is found, still create the customer profile using the lead's `cm_name` stored as metadata. Use a fallback approach:
   - Query `customers` by `student_id` alone (not by `created_by`) to check if a profile already exists from any user
   - If no profile exists, create one with `created_by` set to the matched user ID (if found), or skip `created_by` assignment but still create the record
3. Since `created_by` is required (NOT NULL FK), we need to match CRM names. The fix is to make the CRM matching case-insensitive AND trim-aware, and also handle partial matches

**Revised approach** — The real fix is simpler:

1. **Change the customer lookup**: Instead of requiring both `student_id` AND `created_by` match, check by `student_id` only first. If a profile exists for that student (regardless of who created it), update it. If not, create it only when we have a valid `userId`.
2. **For unmatched CRM names**: Create a second pass that creates profiles assigned to ANY admin user as a fallback, so the profiles exist and can be reassigned later.

Actually, the cleanest approach:

### Revised Plan

**File: `src/components/sharepoint/LeadsImporter.tsx`**

Change Phase 2 logic:
- Remove the `if (!lead.cm_name) continue` and `if (!userId) continue` guards
- First, check if a `customers` row with this `student_id` already exists (regardless of `created_by`)
- If it exists: update it with latest data (student_level, class_consumption_pct, pool_category)
- If it doesn't exist AND we have a matched `userId`: create the profile with that `userId` as `created_by`
- If it doesn't exist AND we have NO matched `userId`: still create the profile, using the importing admin's own `user.id` as `created_by` (since profiles must have a `created_by`). The profile will appear in the system and can be viewed/reassigned.

This ensures every lead in the uploaded file gets a customer profile.

**File: `src/pages/MyCustomers.tsx`**

- The fetch already queries all customers and enriches with `leads_database.class_consumption_this_month` — this will work once profiles exist
- No changes needed here if profiles are created correctly

**File: `src/components/customers/AssignedCustomersTab.tsx`**

- This tab uses `get_leads_by_cm_name` RPC to show leads. Customer profiles created with admin as `created_by` won't show here for agents. Need to ensure agents see customers where the lead's `cm_name` matches their profile's `crm_name`, not just `created_by`.
- Actually this tab shows leads from `leads_database` directly, not from `customers`. So it's fine.

### Summary of Changes

| File | Change |
|------|--------|
| `src/components/sharepoint/LeadsImporter.tsx` | Phase 2: create customer profiles for ALL leads (not just CRM-matched). Look up existing customers by `student_id` only. Use matched `userId` or fall back to the admin user performing the import. |

This is a single-file change that fixes both issues: profiles will exist for all imported leads, and the consumption enrichment in My Customers will work because matching `student_id` rows exist in both `customers` and `leads_database`.

