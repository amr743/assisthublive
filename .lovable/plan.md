

# Plan: CRM Filter + Referral Status Column for Follow-Up Bank

## What We're Building

1. **CRM Name Filter** — A dropdown filter above the entries table to filter by `submitted_by_crm_name`
2. **Status Column** — Shows "Paid", "Showed Up", or empty based on the referral Excel data ("First FT Attend Time" / "First Normal Pay Time")

## How It Works

### Database Change
- Add `referral_status` column (`TEXT`, nullable) to `referral_followup_bank` — values: `'paid'`, `'showed_up'`, or `NULL`

### Referral Import Update (`ReferralImporter.tsx`)
- When inserting follow-up bank entries for not-found referrers, also parse the "First FT Attend Time" and "First Normal Pay Time" columns from the same row
- If "First Normal Pay Time" has a valid date → set `referral_status = 'paid'`
- Else if "First FT Attend Time" has a valid date → set `referral_status = 'showed_up'`
- Also update **existing** follow-up bank entries by `student_id` when re-importing, so status stays current

### Metrics Import Update (`useMetricsImport.ts`)
- During new-format referral processing, after aggregation, batch-update `referral_followup_bank` entries matching each student ID with the correct status

### UI Changes (`ReferralFollowUpBank.tsx`)
- Add a CRM name filter `<Select>` populated from unique `submitted_by_crm_name` values in the current entries list
- Add "Status" column to the table with color-coded badges:
  - Green badge: "Paid"
  - Blue badge: "Showed Up"  
  - No badge: pending/unknown
- Include Status in the Excel export

## Files Modified
- `src/components/dashboard/ReferralFollowUpBank.tsx` — CRM filter + status column
- `src/components/sharepoint/ReferralImporter.tsx` — set status on insert + update existing
- `src/hooks/useMetricsImport.ts` — update follow-up bank status during metrics import
- Database migration — add `referral_status` column

