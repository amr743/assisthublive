

# Fix First-Login Password Reset for All Users

## Problem Identified

Three issues prevent users from resetting their password on first login:

### 1. `update-user-password` Edge Function Not Deployed (Critical)
The function returns 404 when called. The code exists but it was never successfully deployed. This is the **primary blocker** -- when a new user logs in and tries to change their temporary password, the call fails silently.

### 2. Ghost Entries in `config.toml`
The config references three edge functions that no longer exist:
- `send-password-otp` (deleted previously)
- `verify-password-otp` (deleted previously)
- `admin-key-login` (never created as a function folder)

These phantom entries may cause deployment conflicts or errors.

### 3. Two Competing Password Reset Dialogs
There are two separate components that both trigger on `must_reset_password`:

| Component | Location | Trigger |
|-----------|----------|---------|
| `PasswordChangeDialog` | `Auth.tsx` (login page) | Shown right after login, before navigation |
| `PasswordResetDialog` | `ProtectedRoute.tsx` | Shown when navigating to any protected route |

If the `PasswordChangeDialog` on `Auth.tsx` fails (due to the 404), the user gets redirected to `/` where `ProtectedRoute` tries to show `PasswordResetDialog` -- which also calls the same broken function. This creates a confusing dead-end.

## Solution

### Step 1: Redeploy `update-user-password` Edge Function
- Pin the import to `std@0.208.0` (the stable version used by other working functions like `create-user-credentials`)
- Force redeploy to ensure it's live and accessible

### Step 2: Clean Up `config.toml`
Remove the three ghost function entries:
- `[functions.send-password-otp]`
- `[functions.verify-password-otp]`
- `[functions.admin-key-login]`

### Step 3: Consolidate to One Password Reset Dialog
- Keep `PasswordChangeDialog` on `Auth.tsx` as the **primary** first-login handler (it runs immediately after login, before the user navigates anywhere)
- Update `ProtectedRoute.tsx` to also use `PasswordChangeDialog` instead of `PasswordResetDialog` for consistency
- Delete `PasswordResetDialog.tsx` since it duplicates functionality
- Both paths call the same `update-user-password` function, so a single component is cleaner

### Step 4: Improve Error Handling
- Add a clear error message in `PasswordChangeDialog` if the edge function call fails (e.g., "Service temporarily unavailable, please try again")
- Add a retry mechanism or manual fallback so the user isn't stuck in a dead-end

## Files to Modify

| File | Change |
|------|--------|
| `supabase/functions/update-user-password/index.ts` | Pin import to `std@0.208.0` for deployment stability |
| `supabase/config.toml` | Remove 3 ghost function entries |
| `src/components/ProtectedRoute.tsx` | Switch from `PasswordResetDialog` to `PasswordChangeDialog`; pass user name from profile |
| `src/components/auth/PasswordChangeDialog.tsx` | Add better error handling and retry UI |

## Files to Delete

| File | Reason |
|------|--------|
| `src/components/auth/PasswordResetDialog.tsx` | Replaced by `PasswordChangeDialog` |

## Expected Flow After Fix

```text
1. Admin creates user credentials
   --> User gets @assisthub.live email + temp password

2. User logs in at /auth with CRM name + temp password
   --> Auth.tsx detects must_reset_password = true
   --> Shows PasswordChangeDialog (cannot be dismissed)

3. User enters new strong password
   --> Calls update-user-password edge function
   --> Function updates Auth password via admin API
   --> Function sets must_reset_password = false in profiles

4. User is redirected to their role-based dashboard
   --> Agent -> /
   --> Admin -> /admin
   --> RTA/Reporting -> /metrics-dashboard

5. If user somehow bypasses Auth.tsx dialog
   --> ProtectedRoute.tsx catches it as backup
   --> Shows same PasswordChangeDialog
```

## Technical Notes
- The `update-user-password` function authenticates the caller via JWT, extracts their user ID, and uses the admin client to update the password -- this is correct and secure (users can only change their own password)
- The `must_reset_password` flag is cleared server-side by the edge function using the admin client, not by the frontend
- The audit log entry is created automatically for every password change
