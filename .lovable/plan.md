

## Team Ticket Visibility for Team Leaders

### Problem
Currently, Team Leaders cannot see tickets submitted by their team members. The RLS policy `Management can view all tickets` uses `has_role_or_higher(auth.uid(), 2)` which requires level 2 or above (Admin, BLM, OM). Team Leaders are level 3, so they are excluded.

Additionally, the ticket list does not display:
- **Who submitted** the ticket (by CRM name)
- **Which customer** the ticket is linked to (by customer ID/name)

### Changes Required

#### 1. Database: Add RLS Policy for Team Leaders
Add a new SELECT policy on the `tickets` table so Team Leaders can view tickets submitted by members of their team:

```sql
CREATE POLICY "Team leaders can view team tickets"
ON public.tickets FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'team_leader'::app_role)
  AND submitted_by IN (
    SELECT get_team_member_ids(get_user_team_id(auth.uid()))
  )
);
```

#### 2. Frontend: Fetch and Display Submitter CRM Name
In `src/pages/Tickets.tsx`:
- After fetching tickets, resolve `submitted_by` UUIDs to CRM names by querying the `profiles` table
- Display the submitter's CRM name on each ticket row (e.g., "Submitted by: AgentCRMName")
- Store a lookup map of `user_id -> crm_name` in state

#### 3. Frontend: Display Customer ID When Present
In `src/pages/Tickets.tsx`:
- When `customer_id` is not null, fetch the customer's `student_id` from the `customers` table
- Display a badge or label like "Customer: [student_id]" on the ticket row
- This indicates the ticket was submitted from a specific customer profile

#### 4. Frontend: Update Ticket Interface and Rendering
- Extend the `TicketData` interface to include resolved `submitter_crm_name` and `customer_student_id` fields
- Update `renderTicketList` to show these new fields beneath the existing ticket info line

### Technical Details

**Files to modify:**
- `src/pages/Tickets.tsx` -- main ticket list page (add profile/customer lookups, update rendering)
- New database migration -- add Team Leader RLS policy

**No changes needed to:**
- `SubmitTicketDialog` -- already correctly passes `customerId` when submitting from a customer profile
- `TicketDetailDialog` -- already shows ticket details

