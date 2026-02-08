

# Fix Password Reset Flow & Email Delivery

## Issues Found

### Issue 1: CRM Name Duplicate Check Blocks Password Resets
In `create-user-credentials/index.ts` (line 188-200), the function checks if a CRM name exists in `profiles` and returns "CRM name already exists" as an error BEFORE it ever reaches the email-based reset logic (line 202-210). This means:
- The `PasswordResetPanel` sends the user's existing CRM name
- The edge function finds the CRM name in `profiles` and immediately rejects the request
- The password reset code path (which checks by system email) is never reached

**Fix:** Restructure the logic -- when the CRM name already exists, look up the associated user and proceed with a password reset flow instead of rejecting.

### Issue 2: `request-password-reset` Edge Function Has Outdated CORS Headers
The `request-password-reset` function (line 8) uses a minimal CORS header set that is missing the extended `x-supabase-client-*` headers used by the SDK. This can cause preflight failures.

**Fix:** Update CORS headers to match the standard set used in all other edge functions.

### Issue 3: `request-password-reset` Uses Old Dependency Versions
The function imports from `std@0.190.0` and `npm:resend@2.0.0` while all other functions use `std@0.208.0` and `esm.sh/resend@4.0.0`. Inconsistent versions can cause bundling/deployment failures.

**Fix:** Align dependency versions with the rest of the codebase.

### Issue 4: `PasswordResetRequestsPanel` Approval Flow Hits Same CRM Duplicate Bug
When an admin approves a request (line 138-145), it calls `create-user-credentials` with the user's existing CRM name, which gets blocked by the same duplicate check described in Issue 1.

### Issue 5: Agent "user.reset_password" Action Has No Frontend Usage
The `user.reset_password` action permission exists in the database (allowed for admin and BLM) but is never checked in the frontend password reset components. The `PasswordResetRequestForm` in Settings (for agents to request resets) doesn't gate on any action permission -- any logged-in user can submit a request, which is correct. But the form itself works fine already.

---

## Implementation Plan

### Step 1: Fix `create-user-credentials` Edge Function (Critical)

**File: `supabase/functions/create-user-credentials/index.ts`**

Restructure the CRM name check logic (lines 188-200):

**Current flow (broken):**
```text
1. Check CRM name exists -> YES -> Return error "CRM name already exists"
2. Check email exists -> YES -> Reset password (never reached for existing users)
```

**New flow (fixed):**
```text
1. Check CRM name exists -> YES -> Lookup the user_id from the profile
   -> Get the auth user by user_id
   -> Generate new password
   -> Update auth password
   -> Set must_reset_password = true
   -> Send reset email to gmail
   -> Return success with new credentials
2. Check email exists -> YES -> Reset password (handles edge case of profile mismatch)
3. Neither exists -> Create new user (existing flow)
```

Key changes:
- When CRM name exists, fetch the profile's `user_id` to get the auth user
- Reset password via `admin.updateUserById()` instead of rejecting
- Send the reset email to the user's `gmail_email`
- Log the operation as a 'reset' type
- Return `isReset: true` in the response

### Step 2: Fix `request-password-reset` Edge Function

**File: `supabase/functions/request-password-reset/index.ts`**

- Update Deno std import from `0.190.0` to `0.208.0`
- Update Resend import from `npm:resend@2.0.0` to `https://esm.sh/resend@4.0.0`
- Update CORS headers to include full `x-supabase-client-*` headers matching other functions
- Use the shared `getAdminClient` pattern instead of raw `createClient` with service role key

### Step 3: Verify RLS on `password_reset_requests`

Ensure agents can INSERT their own requests and admins can SELECT/UPDATE all requests. The current table should already have appropriate policies, but we verify this is working correctly.

---

## Technical Details

### Edge Function: `create-user-credentials/index.ts` (lines 188-200)

Replace the CRM duplicate rejection block with a proper reset flow:

```text
// Check if CRM name already exists in profiles
const existingProfile = await lookup by CRM name
if (existingProfile) {
  // This is a password RESET for an existing user, not a duplicate creation
  const userId = existingProfile.user_id
  const tempPassword = generatePassword()
  
  // Update auth password
  await supabaseAdmin.auth.admin.updateUserById(userId, { password: tempPassword })
  
  // Set must_reset_password flag
  await supabaseAdmin.from('profiles').update({ must_reset_password: true }).eq('user_id', userId)
  
  // Fetch profile details for email
  const profile = await fetch full profile (name, email, crm_name, gmail_email)
  
  // Log credential operation
  await logCredentialOperation('reset', ...)
  
  // Send reset email if gmail exists
  if (gmail || profile.gmail_email) { send reset email }
  
  // Return success
  return { success: true, isReset: true, temporaryPassword, ... }
}
```

### Edge Function: `request-password-reset/index.ts`

Full rewrite with:
- Modern dependencies (`std@0.208.0`, `esm.sh/resend@4.0.0`)
- Full CORS headers
- Shared admin client (optional, since this runs without user auth context)
- Keep existing email template and admin notification logic

---

## File Changes Summary

| File | Action | Description |
|------|--------|-------------|
| `supabase/functions/create-user-credentials/index.ts` | MODIFY | Fix CRM duplicate check to perform password reset instead of rejecting |
| `supabase/functions/request-password-reset/index.ts` | MODIFY | Update deps, CORS headers, align with codebase standards |

---

## Implementation Sequence

1. Fix `create-user-credentials` CRM duplicate logic (resolves Issues 1 and 4)
2. Update `request-password-reset` with modern deps and CORS (resolves Issues 2 and 3)
3. Deploy both edge functions
4. Test password reset from PasswordResetPanel (admin direct reset)
5. Test password reset request from PasswordResetRequestForm (agent request flow)
6. Test approval flow from PasswordResetRequestsPanel (admin approval)

