
# Fix: Create Credentials Button - Profile Creation Issue

## Problem Analysis

### Root Cause
The "Create Credentials" button successfully creates users in the authentication system, but **profiles and user_roles records are not being created**. This causes:
1. New users cannot log in (CRM name lookup fails - "CRM Name not found")
2. Newly created users are invisible in the system
3. The profile data (role, team assignment, etc.) is lost

### Why This Happens
1. **Missing Trigger**: The `on_auth_user_created` trigger that should auto-create profiles doesn't exist
   - The migration defines it, but Supabase Cloud **doesn't allow triggers on `auth.users`** (protected schema)
   - The `handle_new_user()` function exists but is never called

2. **Edge Function Logic Flaw**: The `create-user-credentials` function:
   - Creates user in `auth.users` ✅
   - Tries to UPDATE `profiles` (fails - no profile exists)
   - Retry with UPSERT silently fails or creates incomplete records

### Evidence from Logs
```
User created successfully: { email: "amrwael7500@gmail.com", crmName: "EGLP-AmrWael", role: "team_leader" }
```
Yet profiles table only has 1 record (the admin user).

---

## Solution

### Phase 1: Fix Edge Function to Create Profiles Directly

**File: `supabase/functions/create-user-credentials/index.ts`**

Replace the UPDATE + retry UPSERT logic with a robust INSERT approach:

```text
Current Flow (Broken):
1. createUser() in auth.users
2. UPDATE profiles WHERE user_id = X (fails - no row)
3. retry with UPSERT (may fail silently)

Fixed Flow:
1. createUser() in auth.users
2. Wait briefly for any async operations
3. INSERT profile with ON CONFLICT DO UPDATE
4. INSERT user_role with ON CONFLICT DO UPDATE
5. Verify both records exist before returning success
```

**Key Changes:**
- Use INSERT with explicit conflict handling instead of UPDATE
- Add verification step to confirm profile was created
- Improve error logging for debugging
- Return detailed error if profile creation fails

### Phase 2: Sync Existing Orphan Users

Create a utility to fix users who were created but missing profiles:

**New Edge Function: `supabase/functions/sync-orphan-users/index.ts`**

This admin-only function will:
1. List all users from `auth.users`
2. Find users without matching profiles
3. Create missing profile records
4. Create missing user_roles records (default: agent)

### Phase 3: Database Migration - Remove Unused Trigger

Clean up the non-functional trigger definition since it cannot work in Supabase Cloud:

**Migration Changes:**
- Drop the `on_auth_user_created` trigger (if somehow exists)
- Add comment explaining why profile creation is handled in edge functions

---

## Implementation Details

### Updated create-user-credentials Logic

```text
// After creating auth user:
const userId = newUser.user.id;

// Step 1: Create profile with INSERT + ON CONFLICT
const { error: profileError } = await supabaseAdmin
  .from('profiles')
  .insert({
    user_id: userId,
    name: employeeName,
    email: gmail,
    crm_name: crmName,
    position: position || null,
    gmail_email: gmail,
    phone_number: phoneNumber || null,
    must_reset_password: true
  })
  .onConflict('user_id')
  .merge(); // or: ignore()

// Step 2: Create/update user role
const { error: roleError } = await supabaseAdmin
  .from('user_roles')
  .insert({
    user_id: userId,
    role: newUserRole
  })
  .onConflict('user_id')
  .merge();

// Step 3: Verify profile exists
const { data: verifyProfile } = await supabaseAdmin
  .from('profiles')
  .select('id, crm_name')
  .eq('user_id', userId)
  .single();

if (!verifyProfile) {
  throw new Error('Profile creation failed - verification check');
}
```

### Sync Orphan Users Function

Admin-only endpoint to fix existing orphaned auth users:

```text
POST /sync-orphan-users

Response:
{
  success: true,
  synced: 3,
  users: [
    { email: "amrwael7500@gmail.com", profileCreated: true, roleCreated: true }
  ]
}
```

---

## Files to Modify

| File | Change |
|------|--------|
| `supabase/functions/create-user-credentials/index.ts` | Replace UPDATE logic with INSERT + ON CONFLICT, add verification |
| `supabase/functions/sync-orphan-users/index.ts` | **NEW** - Admin utility to fix orphan users |
| `supabase/config.toml` | Add new edge function entry |
| `src/pages/AdminDashboard.tsx` | Add "Sync Users" button for orphan recovery |

---

## Testing Plan

After implementation:
1. **Test new user creation**: Create a test user via "Create Credentials" button
2. **Verify login**: Log in with the new CRM name and temporary password
3. **Check profile**: Confirm profile appears in User Profile Editor
4. **Check role**: Verify role is correctly assigned
5. **Run sync**: Test "Sync Orphan Users" to fix any existing broken users
6. **Multi-user test**: Create 3-4 users to verify system handles multiple users

---

## Summary

The fix involves:
1. **Edge function rewrite** - Reliable INSERT-based profile creation with verification
2. **Orphan user recovery** - Utility to fix existing users missing profiles
3. **No trigger dependency** - Works correctly in Supabase Cloud environment

After this fix, the Create Credentials button will:
- Create user in authentication ✓
- Create profile with all metadata ✓
- Assign correct role ✓
- Allow immediate login ✓
- Support 18-20+ users ✓
