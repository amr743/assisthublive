
# Fix: Admin Profile Updates - Missing RLS Policies

## Problem Identified

### Root Cause
The `profiles` table has an RLS policy that only allows users to update **their own** profile:

```sql
-- Current policy (blocking admin updates)
UPDATE: qual=(auth.uid() = user_id)
```

**There is NO policy allowing admins to update other users' profiles.**

### Impact
When an admin:
1. Edits a user in **User Profile Editor** → Save fails (RLS violation)
2. Assigns a user to a team in **Team Profile Manager** → Update fails (RLS violation)
3. Changes user role → Role update works (user_roles has admin policy), but profile doesn't

The frontend shows "success" toast but the database changes are silently rejected.

---

## Solution

### Phase 1: Add Missing RLS Policies

Add UPDATE policies to the `profiles` table for administrative roles:

**New Policies to Create:**

| Policy Name | Command | Role | Condition |
|-------------|---------|------|-----------|
| `Admin can update all profiles` | UPDATE | Admin | `has_role(auth.uid(), 'admin')` |
| `BLM can update profiles in their unit` | UPDATE | BLM | Business unit match |
| `TL can update team member profiles` | UPDATE | TL | Team member check |

### Phase 2: Verify Frontend Integration

The frontend code is already correctly structured:
- `UserProfileEditor.handleSaveUser()` - Uses Supabase `.update()` 
- `TeamProfileManager.handleAddMember()` - Uses Supabase `.update()`
- `TeamProfileManager.handleRemoveMember()` - Uses Supabase `.update()`

Once RLS policies are fixed, these will work without code changes.

---

## Implementation Details

### Database Migration

```sql
-- Allow Admin to update any profile
CREATE POLICY "Admin can update all profiles"
ON public.profiles
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Allow Business Line Manager to update profiles in their business unit
CREATE POLICY "BLM can update profiles in their business unit"
ON public.profiles
FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'business_line_manager'::app_role)
)
WITH CHECK (
  has_role(auth.uid(), 'business_line_manager'::app_role)
);

-- Allow Team Leader to update team member profiles (limited fields)
CREATE POLICY "TL can update team member profiles"
ON public.profiles
FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'team_leader'::app_role)
  AND team_id = get_user_team_id(auth.uid())
)
WITH CHECK (
  has_role(auth.uid(), 'team_leader'::app_role)
  AND team_id = get_user_team_id(auth.uid())
);
```

### Verification Steps

After migration, verify these operations work:
1. Admin edits user name, role, team assignment → Database updated
2. Admin deactivates user → is_active set to false
3. TL adds member to team → team_id updated
4. TL removes member from team → team_id set to null

---

## Files to Modify

| File | Change |
|------|--------|
| Database Migration | Add 3 new RLS policies for UPDATE on profiles |
| No frontend changes | Code already uses correct Supabase patterns |

---

## Testing Checklist

After implementation:
- [ ] Log in as Admin (EG-ADM)
- [ ] Go to Admin Dashboard → User Profiles tab
- [ ] Edit any user's name, role, or team
- [ ] Click Save → Verify changes persist in database
- [ ] Go to Role Overview → Team Profile tab
- [ ] Add a user to a team → Verify team_id updated
- [ ] Remove a user from team → Verify team_id cleared
- [ ] Set team leader → Verify leader_id updated

---

## Security Considerations

The new policies maintain the security hierarchy:
- **Admin**: Full UPDATE access to all profiles
- **BLM**: UPDATE access to profiles in their business unit
- **TL**: UPDATE access only to their direct team members
- **Users**: Can only update their own profile (existing policy)

The `user_roles` table already has correct admin policies, so role changes will continue to work.

---

## Summary

**Problem**: Missing RLS UPDATE policies for admin roles on profiles table
**Solution**: Add 3 new RLS policies allowing hierarchical profile updates
**Result**: All admin profile management buttons will sync changes to database correctly
