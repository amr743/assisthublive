
# Fix Admin Login Edge Function & Verify Security Fixes

## Overview
This plan addresses the edge function error, verifies the customers table RLS fix, and ensures admin credentials are dynamically fetched to avoid stale data.

---

## Root Cause Analysis

### Edge Function Error
The screenshot shows "Edge Function returned a non-2xx status code" which occurs when:
- **`admin-key-login`** cannot access `SUPABASE_SERVICE_ROLE_KEY` (returns 500 in some paths)
- The function falls back to `requiresManualLogin: true` but client error handling may show a generic error

**Current behavior in `admin-key-login`:**
```text
1. Validates admin key → SUCCESS
2. Checks SUPABASE_SERVICE_ROLE_KEY → NOT FOUND (< 100 chars)
3. Falls back to requiresManualLogin response
```

**Difference from working functions (`generate-admin-password`, `seed-admin-users`):**
```text
These use: const token = serviceRoleKey || Deno.env.get('ghhhh')
admin-key-login uses: only SUPABASE_SERVICE_ROLE_KEY (no fallback)
```

### Customers Table RLS - VERIFIED FIXED
Current policies on `customers` table:
| Policy | Command | Access |
|--------|---------|--------|
| Agents can view customers they created | SELECT | `created_by = auth.uid()` |
| Management can view all customers | SELECT | `has_role_or_higher(auth.uid(), 2)` |
| Require authentication | ALL | `auth.uid() IS NOT NULL` |

The "Team leaders can view team customers" policy was successfully dropped.

---

## Implementation Plan

### Phase 1: Fix `admin-key-login` Edge Function

**File: `supabase/functions/admin-key-login/index.ts`**

Update lines 74-100 to use the same fallback mechanism as other functions:

```typescript
// Current (broken):
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if (!serviceRoleKey || serviceRoleKey.length < 100) {
  // Falls back to manual login
}

// Fixed (with fallback):
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const adminToken = Deno.env.get('ghhhh');
const token = serviceRoleKey || adminToken;

if (!token || token.length < 10) {
  // Return manual login only if NO token available
}
```

This ensures auto-login works when `ghhhh` secret is available.

### Phase 2: Dynamic Admin Key Fetching

**File: `src/components/role-overview/AdminCredentialsManager.tsx`**

Problem: Admin keys are hardcoded and become stale when `seed-admin-users` regenerates them.

Solution: Fetch admin users dynamically from database:

```typescript
// Add state for dynamic admin data
const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);

// Fetch admin users on mount
useEffect(() => {
  const fetchAdmins = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('user_id, name, email, crm_name, phone_number')
      .eq('position', 'System Administrator');
    
    // Admin keys cannot be fetched directly (RLS blocks)
    // Display without hardcoded keys
  };
  fetchAdmins();
}, []);
```

Note: Admin keys are stored hashed and cannot be retrieved. The UI should show admin info but not attempt to display keys (they're only known at generation time).

### Phase 3: Update Security Finding Status

Mark `customers_table_sensitive_data` as resolved since RLS now correctly restricts access to:
- Own customers only (`created_by = auth.uid()`)
- Management oversight (`has_role_or_higher(auth.uid(), 2)`)

---

## Files to Modify

| File | Changes |
|------|---------|
| `supabase/functions/admin-key-login/index.ts` | Add `ghhhh` fallback for service role key |
| `src/components/role-overview/AdminCredentialsManager.tsx` | Fetch admin profiles dynamically, remove hardcoded keys |

---

## Security Verification

After implementation:
1. Test admin login flow end-to-end
2. Verify auto-login works with valid admin key
3. Confirm customers table access is restricted
4. Run security scan to verify finding is resolved

---

## Login Flow After Fix

```text
1. Admin enters key at /admin-login
2. Edge function validates key via database function
3. Edge function generates temp password (using ghhhh fallback)
4. Auto-login with temp credentials
5. If must_reset_password = true → OTP verification
6. Set permanent password
7. Login complete
```

---

## Technical Details

### Updated Admin Key Login Logic

```typescript
// Create admin client with fallback
function createAdminClient() {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const adminToken = Deno.env.get('ghhhh');
  
  const token = serviceRoleKey || adminToken;
  if (!token || token.length < 10) {
    return { client: null, error: 'No admin token available' };
  }
  
  return {
    client: createClient(supabaseUrl, token, {
      auth: { autoRefreshToken: false, persistSession: false }
    }),
    error: null
  };
}
```

### Current Admin Credentials

| Admin | Email | Status |
|-------|-------|--------|
| Allam Rafat | allam@51talk.com | Active, linked to key |
| Amr Wael | amrwael@51talk.com | Active, linked to key |

Note: Admin keys are regenerated each time `seed-admin-users` runs. The actual key values were shown in the function output but should be communicated securely to the admins.

---

## Deliverables

1. Fixed `admin-key-login` with fallback token support
2. Dynamic admin profile loading in UI
3. Verified customers RLS is working correctly
4. Security finding marked as resolved
