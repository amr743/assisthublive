
# Implement Explicit Authentication Requirement for Profiles Table

## Problem Analysis

The `profiles` table contains sensitive employee information (emails, phone numbers, recovery emails). Currently:

| Policy | Roles | Risk |
|--------|-------|------|
| Admin can view all profiles | `{public}` | Applies to unauthenticated |
| BLM can view all profiles | `{public}` | Applies to unauthenticated |
| Users can view own full profile | `{public}` | Applies to unauthenticated |

While the `USING` clauses check `auth.uid()` (which returns NULL for anonymous users), the policies technically apply to the public role. Best practice is defense-in-depth with an explicit RESTRICTIVE policy.

---

## Solution Architecture

```text
┌─────────────────────────────────────────────────────────────────┐
│                    PROFILES TABLE ACCESS                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  REQUEST ────► RESTRICTIVE POLICY ────► PERMISSIVE POLICIES     │
│                (auth.uid() IS NOT NULL)     (role-based)        │
│                     │                           │               │
│               MUST PASS                   MUST PASS             │
│                     │                           │               │
│                     ▼                           ▼               │
│              ┌───────────┐              ┌─────────────┐         │
│              │  Blocked  │              │  Access     │         │
│              │  if NULL  │              │  Granted    │         │
│              └───────────┘              └─────────────┘         │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Implementation Steps

### 1. Add RESTRICTIVE Authentication Policy

Create a new RESTRICTIVE policy that requires authentication for ALL operations:

```sql
CREATE POLICY "Require authentication for profiles access"
ON public.profiles
AS RESTRICTIVE
FOR ALL
TO public
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);
```

**Why RESTRICTIVE?**
- RESTRICTIVE policies must ALL pass (AND logic)
- PERMISSIVE policies need at least ONE to pass (OR logic)
- Combining both ensures authentication is always required, regardless of other policies

### 2. Update SELECT Policies to Target `authenticated` Role

Drop and recreate the SELECT policies with proper role targeting:

```sql
-- Drop existing public-targeted SELECT policies
DROP POLICY IF EXISTS "Admin can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "BLM can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own full profile" ON public.profiles;

-- Recreate with authenticated role
CREATE POLICY "Admin can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "BLM can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'business_line_manager'::app_role));

CREATE POLICY "Users can view own full profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (user_id = auth.uid());
```

---

## Security Layers After Implementation

| Layer | Type | Purpose |
|-------|------|---------|
| 1 | RESTRICTIVE | Block ALL unauthenticated access |
| 2 | TO authenticated | Explicit role targeting |
| 3 | USING clause | Fine-grained access control |

---

## Database Migration

Single migration file to apply all changes:

```sql
-- Migration: Add explicit authentication requirement for profiles table

-- Step 1: Add RESTRICTIVE policy requiring authentication
-- This provides defense-in-depth - even if other policies have bugs,
-- unauthenticated access is always blocked
CREATE POLICY "Require authentication for profiles access"
ON public.profiles
AS RESTRICTIVE
FOR ALL
TO public
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- Step 2: Update SELECT policies to target authenticated role
-- Drop existing policies that target public role
DROP POLICY IF EXISTS "Admin can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "BLM can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own full profile" ON public.profiles;

-- Recreate with proper authenticated role targeting
CREATE POLICY "Admin can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "BLM can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'business_line_manager'::app_role));

CREATE POLICY "Users can view own full profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (user_id = auth.uid());
```

---

## Technical Details

### Why This Approach?

1. **RESTRICTIVE Policy**: Acts as a gatekeeper - ALL RESTRICTIVE policies must pass
2. **TO authenticated**: Explicitly limits which database roles can use the policy
3. **Belt and suspenders**: Even if one layer fails, others protect the data

### Policy Evaluation Flow

```text
Unauthenticated Request:
├── RESTRICTIVE "Require authentication" → auth.uid() IS NOT NULL → FALSE → BLOCKED

Authenticated Request:
├── RESTRICTIVE "Require authentication" → auth.uid() IS NOT NULL → TRUE
└── PERMISSIVE "Admin can view..." → has_role(...) → TRUE/FALSE
    └── If TRUE → ACCESS GRANTED
    └── If FALSE → Check next PERMISSIVE policy
```

---

## Files to Create

| File | Purpose |
|------|---------|
| `supabase/migrations/[timestamp]_profiles_auth_requirement.sql` | Add RESTRICTIVE policy, update SELECT policies |

---

## Testing Checklist

After implementation:
- [ ] Verify RESTRICTIVE policy exists in pg_policies
- [ ] Confirm SELECT policies target `authenticated` role
- [ ] Test unauthenticated API request returns 403/empty
- [ ] Test authenticated admin can view all profiles
- [ ] Test authenticated user can view own profile
- [ ] Test authenticated user cannot view other profiles

---

## Summary

This implementation adds explicit authentication requirements to the profiles table through:

1. **RESTRICTIVE Policy**: Blocks ALL unauthenticated access as a baseline
2. **Role Targeting**: Updates SELECT policies to target `authenticated` role only
3. **Defense-in-Depth**: Multiple layers ensure data protection even if one layer has bugs
