
# Authentication System Overhaul

## Executive Summary
This plan removes the special admin key login system and implements a unified authentication flow where all users (including admins) login using CRM name + password. The system will route users to role-appropriate interfaces automatically after login.

---

## Current State Analysis

### What Exists Today
| Component | Current Behavior |
|-----------|------------------|
| `/admin-login` route | Special admin key entry for admin access |
| `/auth` route | CRM name or email + password login |
| Admin keys table | Stores hashed admin keys linked to users |
| Role-based sidebar | Filters navigation based on user role |
| First-time password reset | Enforced via `must_reset_password` flag |
| Gmail recovery email | Optional field in profiles |

### Files to Modify/Remove
- `src/pages/AdminLogin.tsx` - **DELETE**
- `src/pages/Auth.tsx` - Remove admin login button
- `src/App.tsx` - Remove `/admin-login` route
- `supabase/functions/admin-key-login/` - **DELETE**
- `supabase/functions/seed-admin-users/` - Update to remove admin key generation
- `src/components/role-overview/AdminCredentialsManager.tsx` - Remove admin key display
- Database migration - Deprecate `admin_keys` table

---

## New Authentication Flow

```text
User Flow:
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│  1. User visits /auth                                           │
│     ↓                                                           │
│  2. Enters CRM Name + Password                                  │
│     ↓                                                           │
│  3. System validates credentials                                │
│     ↓                                                           │
│  4. If must_reset_password = true → OTP verification flow       │
│     ↓                                                           │
│  5. Fetch user role from user_roles table                       │
│     ↓                                                           │
│  6. Redirect to role-appropriate dashboard:                     │
│     • Admin → /admin                                            │
│     • Agent/Trainee → / (Home)                                  │
│     • Team Leader+ → / (Home with management views)             │
│     • Quality/Trainer → / (Home with QA tools)                  │
│     • Reporting/RTA → /metrics-dashboard                        │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Implementation Plan

### Phase 1: Database Changes

**Migration: Deprecate Admin Keys**
```sql
-- Deactivate all admin keys (soft delete for audit trail)
UPDATE public.admin_keys SET is_active = false;

-- Add index for faster role lookups
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id_role 
ON public.user_roles(user_id, role);

-- Make recovery_email (Gmail) recommended but not required
-- (keeping flexibility for corporate policy changes)
COMMENT ON COLUMN public.profiles.recovery_email IS 
  'Gmail account for password recovery and identity verification';
```

### Phase 2: Remove Admin Key System

**Files to Delete:**
1. `src/pages/AdminLogin.tsx`
2. `supabase/functions/admin-key-login/index.ts`

**Files to Update:**

**`src/App.tsx`** - Remove admin-login route
```typescript
// REMOVE this route:
// <Route path="/admin-login" element={<AdminLogin />} />
```

**`src/pages/Auth.tsx`** - Remove admin access button
```typescript
// REMOVE the admin access section:
// <div className="pt-4 border-t">
//   <Button variant="outline" onClick={() => navigate('/admin-login')}>
//     <Shield className="mr-2 h-4 w-4" />
//     Admin Access
//   </Button>
// </div>
```

### Phase 3: Role-Based Routing After Login

**`src/components/ProtectedRoute.tsx`** - Add role-based redirect logic
```typescript
// After authentication, redirect based on role:
const roleDefaultRoutes: Record<AppRole, string> = {
  admin: '/admin',
  business_line_manager: '/',
  operation_manager: '/',
  team_leader: '/',
  quality: '/',
  coach: '/',
  senior_agent: '/',
  agent: '/',
  trainee: '/',
  trainer: '/',
  lnd_management: '/',
  realtime_analyst: '/metrics-dashboard',
  reporting_team: '/metrics-dashboard',
};

// On first login after authentication, redirect to role-appropriate page
```

**`src/contexts/AuthContext.tsx`** - Add role-based default route
```typescript
// Add function to get default route based on role
const getDefaultRoute = (role: AppRole): string => {
  const routes: Record<AppRole, string> = {
    admin: '/admin',
    realtime_analyst: '/metrics-dashboard',
    reporting_team: '/metrics-dashboard',
    // All others default to home
    ...Object.fromEntries(
      ['business_line_manager', 'operation_manager', 'team_leader', 
       'quality', 'coach', 'senior_agent', 'agent', 'trainee', 
       'trainer', 'lnd_management'].map(r => [r, '/'])
    )
  };
  return routes[role] || '/';
};
```

### Phase 4: Update Admin Credential Management

**`src/components/role-overview/AdminCredentialsManager.tsx`**
- Remove admin key display section
- Keep admin user management (name, email, CRM name)
- Admin accounts are created the same way as other users via CreateCredentialsDialog

**`supabase/functions/seed-admin-users/index.ts`**
- Remove admin key generation
- Keep user creation with `role: 'admin'`
- Admins login like everyone else with CRM name + password

### Phase 5: Gmail Account Linking (Enhanced)

**`src/components/role-overview/CreateCredentialsDialog.tsx`**
- Make recovery email (Gmail) more prominent
- Add validation that recovery email should be Gmail format
- Display warning if no Gmail provided

```typescript
// Add Gmail validation
const isGmailAccount = (email: string) => 
  email.toLowerCase().endsWith('@gmail.com');

// Show recommendation if not Gmail
{recoveryEmail && !isGmailAccount(recoveryEmail) && (
  <Alert>
    <AlertDescription>
      We recommend using a Gmail account for recovery purposes.
    </AlertDescription>
  </Alert>
)}
```

---

## Role-to-Interface Mapping

| Position/Role | Default Route | Primary Interface |
|---------------|---------------|-------------------|
| Admin | `/admin` | Admin Dashboard with full system control |
| Business Line Manager | `/` | Home + Leadership dashboards |
| Operation Manager | `/` | Home + Team performance views |
| Team Leader | `/` | Home + Team management tools |
| Quality Analyst | `/` | Home + QA monitoring tools |
| Coach | `/` | Home + Coaching hub access |
| Senior Agent | `/` | Home + Small team view |
| Agent | `/` | Home + Basic agent tools |
| Trainee | `/` | Home + Training materials |
| Trainer | `/` | Home + Training management |
| L&D Management | `/` | Home + L&D oversight |
| Real-time Analyst | `/metrics-dashboard` | Metrics Dashboard for live monitoring |
| Reporting Team | `/metrics-dashboard` | Metrics Dashboard for reports |

---

## Files Changed Summary

| Action | File | Description |
|--------|------|-------------|
| DELETE | `src/pages/AdminLogin.tsx` | Remove admin key login page |
| DELETE | `supabase/functions/admin-key-login/` | Remove admin key edge function |
| MODIFY | `src/App.tsx` | Remove `/admin-login` route |
| MODIFY | `src/pages/Auth.tsx` | Remove admin access button |
| MODIFY | `src/contexts/AuthContext.tsx` | Add role-based default route helper |
| MODIFY | `src/components/ProtectedRoute.tsx` | Add first-login role redirect |
| MODIFY | `src/components/role-overview/AdminCredentialsManager.tsx` | Remove admin key display |
| MODIFY | `supabase/functions/seed-admin-users/index.ts` | Remove admin key generation |
| MODIFY | `src/components/role-overview/CreateCredentialsDialog.tsx` | Enhance Gmail recommendation |
| CREATE | Migration file | Deprecate admin_keys table |

---

## Security Considerations

1. **No Special Admin Entry Point** - Admins login through the same `/auth` page, reducing attack surface
2. **Role Stored in Database** - Admin status checked from `user_roles` table (server-side)
3. **First-Login Password Reset** - All new accounts require OTP verification
4. **Gmail Recovery** - Recommended for identity verification and password recovery
5. **Audit Trail** - Admin keys table preserved (deactivated) for historical records

---

## Testing Checklist

After implementation:
- [ ] Admin can login at `/auth` with CRM name + password
- [ ] Admin is redirected to `/admin` after login
- [ ] Agent is redirected to `/` after login
- [ ] RTA is redirected to `/metrics-dashboard` after login
- [ ] `/admin-login` route returns 404
- [ ] New user creation works without admin keys
- [ ] First-time password reset flow works for all roles
- [ ] Sidebar shows correct navigation based on role

---

## Rollback Plan

If issues occur:
1. Re-enable admin keys in database: `UPDATE admin_keys SET is_active = true`
2. Restore `AdminLogin.tsx` and route from git
3. Restore edge function from git
4. Admin key login will work as fallback

