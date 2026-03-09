

# Fix: IUR Slots RLS Policy Blocking Admin Import

## Root Cause

The `iur_slots` table has this RLS policy for INSERT:
- **"Users can manage own slots"** → `WITH CHECK (auth.uid() = user_id)`

When an admin uploads the Excel and inserts slots for other users, each row's `user_id` is the target agent — not the admin. The policy rejects every row.

## Fix

Add a new RLS policy allowing admins (and team leaders/managers) to insert slots for any user:

```sql
CREATE POLICY "Admins can manage all slots"
ON public.iur_slots
FOR ALL
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'business_line_manager')
  OR public.has_role(auth.uid(), 'team_leader')
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'business_line_manager')
  OR public.has_role(auth.uid(), 'team_leader')
);
```

## Files Modified

- **Database migration only** — add the permissive RLS policy. No code changes needed.

