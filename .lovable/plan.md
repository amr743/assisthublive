

# Fix User Access After Credential Creation

## Problem Identified

After investigating the full authentication pipeline, I found **4 specific issues** that prevent created users from reliably accessing the system after their temporary password is generated.

### Issue 1: Case-Sensitive CRM Name Lookup (Login Blocked)
The `get_login_email_by_crm` database function uses an **exact match** (`p.crm_name = crm_name_input`). If a user types `eglp-amrwael` instead of `EGLP-AmrWael`, login fails silently with "CRM Name not found." This is the most common reason users can't log in.

### Issue 2: Whitespace in CRM Names (Login Blocked)
Two users currently have corrupted CRM names in the database:
- ` EGLP-ibrahimmag` (leading space) -- generated a bad email: `eglp-ibrahimmag@assisthub.live` (prefix not stripped)
- `EGLP-eslammohamed ` (trailing space) -- login works only if the user types the trailing space

Neither the credential creation form nor the backend function trims whitespace before saving.

### Issue 3: No `is_active` Check at Login
The `get_login_email_by_crm` function returns emails for **deactivated users** (`is_active = false`). User "Sahar Saleh" has `is_active = false` but could still attempt login. Conversely, there's no clear feedback that their account is deactivated.

### Issue 4: Profile Query May Fail Silently (Post-Login)
After successful authentication, the `AuthContext.fetchUserProfile` fetches the profile with `.single()`. If the profile query fails (e.g., RLS issue, missing profile), the error is caught and logged but the user gets a blank state -- no profile, no role, defaults to `agent`. The UI doesn't show any error to the user.

---

## Solution

### Fix 1: Case-Insensitive + Trimmed CRM Lookup (Database Migration)

Update the `get_login_email_by_crm` function to:
- Use `LOWER(TRIM(p.crm_name)) = LOWER(TRIM(crm_name_input))` for matching
- Filter out `is_active = false` profiles
- Return `is_active` status for better error messaging

```sql
CREATE OR REPLACE FUNCTION public.get_login_email_by_crm(crm_name_input text)
RETURNS TABLE(email text, gmail_email text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT p.email, p.gmail_email
  FROM public.profiles p
  WHERE LOWER(TRIM(p.crm_name)) = LOWER(TRIM(crm_name_input))
    AND (p.is_active = true OR p.is_active IS NULL)
  LIMIT 1;
END;
$$;
```

### Fix 2: Clean Up Existing Bad Data (Database Migration)

In the same migration, clean up whitespace in existing CRM names and fix the corrupted email:

```sql
UPDATE profiles SET crm_name = TRIM(crm_name) WHERE crm_name != TRIM(crm_name);
UPDATE profiles SET email = 'ibrahimmag@assisthub.live' WHERE user_id = '0a6b0bbd-0166-402c-8621-427cdb0cdd97';
```

Also update the auth.users email for Ibrahim via the edge function (since we can't modify auth schema directly from SQL).

### Fix 3: Trim + Sanitize CRM Name at Creation Time

**`supabase/functions/create-user-credentials/index.ts`** -- Add `trim()` to the CRM name before processing:

```typescript
const trimmedCrmName = crmName.trim();
// Use trimmedCrmName everywhere instead of raw crmName
```

**`src/components/credentials/CreateCredentialForm.tsx`** -- Add `trim()` before sending to the backend.

### Fix 4: Frontend Login -- Trim Input + Better Error Handling

**`src/pages/Auth.tsx`** -- Changes:
- Trim the identifier input before lookup: `const trimmedIdentifier = identifier.trim()`
- Show specific error when user account is deactivated
- Show clearer error messages for CRM lookup failures

### Fix 5: AuthContext Resilience

**`src/contexts/AuthContext.tsx`** -- Changes:
- If `fetchUserProfile` fails, set an error state rather than silently defaulting to `agent`
- Add a retry mechanism (one retry after 1 second) for profile fetch failures
- Log meaningful error messages

### Fix 6: Fix Ibrahim's Auth Email (Edge Function Call)

Create a one-time admin operation to update Ibrahim's auth email from `eglp-ibrahimmag@assisthub.live` to `ibrahimmag@assisthub.live` using the admin API. This will be done via the existing `update-user-password` pattern, or a direct admin call during the seed process.

---

## File Changes Summary

| File | Action | Description |
|------|--------|-------------|
| Database migration | CREATE | Fix `get_login_email_by_crm` (case-insensitive, trim, is_active check) + clean up bad CRM data |
| `supabase/functions/create-user-credentials/index.ts` | MODIFY | Add `.trim()` to CRM name input before processing |
| `src/components/credentials/CreateCredentialForm.tsx` | MODIFY | Trim CRM name before sending to backend |
| `src/pages/Auth.tsx` | MODIFY | Trim identifier input, improve error messages for deactivated accounts |
| `src/contexts/AuthContext.tsx` | MODIFY | Add retry logic for profile fetch, better error state handling |

---

## Technical Notes

- The `get_login_email_by_crm` function is `SECURITY DEFINER` so it bypasses RLS -- this is correct since unauthenticated users need it to resolve CRM names at login
- The `is_active` filter ensures deleted/deactivated users get a clean "CRM Name not found" error rather than an "Invalid credentials" error after auth fails
- The `email_confirm: true` flag in `createUser` is already set correctly -- users don't need email verification
- Existing users with `must_reset_password: true` (Lynn, Emma Zhu) can still log in; they just see the password change dialog
- The profile RLS policy "Users can view own full profile" (`user_id = auth.uid()`) ensures every authenticated user can read their own profile -- no RLS issue there
- The user_roles RLS policy "Users can view their own role" (`auth.uid() = user_id`) ensures every user can read their own role

