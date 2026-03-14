

# Plan: Give Team Leaders Ticket Assignment Access

## Root Cause

The `tickets` table has an UPDATE RLS policy "Management can update any ticket" that uses `has_role_or_higher(auth.uid(), 2)`, which only allows roles at level 2 or above (Admin, BLM, Operation Manager). Team Leaders are level 3, so their assignment updates are silently rejected by the database.

## Fix

Add a new RLS policy allowing Team Leaders to update tickets submitted by their team members. This follows the same pattern used for the team leader SELECT policy.

### Database Migration

```sql
-- Allow team leaders to update tickets from their team
CREATE POLICY "Team leaders can update team tickets"
ON public.tickets
FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'team_leader'::app_role)
  AND submitted_by IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
)
WITH CHECK (
  has_role(auth.uid(), 'team_leader'::app_role)
  AND submitted_by IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);
```

No frontend changes are needed — the UI already includes team leaders in `isManagement` and shows the Assign button. The only issue is the database rejecting the update.

