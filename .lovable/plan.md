

## Plan: Referral Report Import + Referral Bank on Customer Profile

### Understanding

The referral report Excel has rows where each row contains a **referral student ID** and a **referring customer's student ID** (the customer already in the system). The admin uploads this daily. Each customer profile should show a "Referral Bank" section listing the student IDs they've referred.

### Database Changes

1. **New table: `customer_referrals`**
   - `id` (uuid, PK)
   - `customer_id` (uuid, FK → customers.id) — the referring customer
   - `referral_student_id` (text) — the referred student's ID from the report
   - `referral_student_name` (text, nullable) — name if available in report
   - `imported_at` (timestamptz, default now())
   - `import_batch` (text, nullable) — file name for tracking
   - Unique constraint on `(customer_id, referral_student_id)` to avoid duplicates
   - RLS: authenticated users can read; inserts handled via service role or admin

2. **RLS policies**: Allow all authenticated users to SELECT. INSERT/UPDATE restricted or done server-side.

### New Component: `ReferralImporter`

- Similar pattern to `IURImporter` — upload Excel/CSV, parse rows
- Flexible column detection for "Student ID" (the referral) and "Referrer Student ID" / "Customer ID" (the customer who referred)
- Match referrer student IDs against `customers.student_id` to get `customer_id`
- Upsert into `customer_referrals` (on conflict `customer_id, referral_student_id` do nothing)
- Log to `data_flow_logs`
- Show preview, progress, and results

### SharePoint Database Page Update

- Add a third tab "Referral Report" alongside "Leads Database" and "IUR Report" in the admin import section

### Customer Profile Card Update

- Add a "Referral Bank" section at the bottom of `CustomerProfileCard`
- Query `customer_referrals` where `customer_id = customer.id`
- Display as a list/grid of referral student IDs with badges
- Show count in the section header

### Customer Interface Update

- Add `referral_count` or fetch referrals separately in the profile card (no schema change to `customers` table needed — just a query)

### Files to Create/Modify

| File | Action |
|------|--------|
| Migration SQL | Create `customer_referrals` table + RLS |
| `src/components/sharepoint/ReferralImporter.tsx` | New — import UI |
| `src/pages/SharePointDatabase.tsx` | Add "Referral Report" tab |
| `src/components/live-call/CustomerProfileCard.tsx` | Add "Referral Bank" section |
| `src/components/live-call/CustomerSearch.tsx` | No change needed (referrals fetched separately) |

### Referral Bank UI (in CustomerProfileCard)

- Section with a gift/users icon and "Referral Bank" title
- Badge showing count
- List of referral student IDs as small badges
- If empty: "No referrals recorded"

