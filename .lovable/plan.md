
# Admin Login & Role-Based Access Verification

## Testing Steps

### 1. Test Admin Key Login
1. Navigate to `/admin-login`
2. Enter admin key: `admin4`
3. Click "Access Admin Panel"
4. **Expected**: Redirects to main dashboard (`/`) with full admin access

### 2. Verify Admin Access
Once logged in as admin:
- All sidebar tabs should be visible
- Admin Dashboard accessible at `/admin`
- Can create new user credentials
- Can access Role Overview, System Settings, SharePoint Database

### 3. Test Credential Creation Flow
1. Go to Admin Dashboard or Role Overview
2. Click "Create User Credentials"
3. Fill in: Employee Name, CRM Name, Role, 51Talk Email
4. Generate credentials
5. **Verify**: New user appears in profiles with linked role

---

## Required Fix: Populate Role Hierarchy Table

The `role_hierarchy` table is empty but required for proper RLS policy evaluation. Add the following data:

```sql
INSERT INTO role_hierarchy (role, level, reports_to) VALUES
  ('admin', 0, NULL),
  ('business_line_manager', 1, 'admin'),
  ('operation_manager', 2, 'business_line_manager'),
  ('team_leader', 3, 'operation_manager'),
  ('quality', 3, 'operation_manager'),
  ('realtime_analyst', 3, 'operation_manager'),
  ('reporting_team', 3, 'operation_manager'),
  ('lnd_management', 3, 'operation_manager'),
  ('trainer', 4, 'lnd_management'),
  ('coach', 4, 'team_leader'),
  ('senior_agent', 4, 'team_leader'),
  ('agent', 5, 'senior_agent'),
  ('trainee', 5, 'trainer');
```

This enables `has_role_or_higher()` function to work correctly for RLS policies.

---

## Architecture Confirmation

### Data Flow
```text
┌─────────────────────────────────────────────────────────────┐
│                    CREATE CREDENTIALS                        │
├─────────────────────────────────────────────────────────────┤
│  Admin enters employee details                               │
│         ↓                                                    │
│  Edge Function: create-user-credentials                      │
│         ↓                                                    │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐      │
│  │ auth.users  │ → │  profiles   │ → │ user_roles  │      │
│  │ (Supabase)  │    │ (profile    │    │ (role       │      │
│  │             │    │  data)      │    │  assignment)│      │
│  └─────────────┘    └─────────────┘    └─────────────┘      │
├─────────────────────────────────────────────────────────────┤
│                       USER LOGIN                             │
├─────────────────────────────────────────────────────────────┤
│  User enters CRM name or email                               │
│         ↓                                                    │
│  Look up profile by crm_name (if needed)                     │
│         ↓                                                    │
│  Sign in with email/password                                 │
│         ↓                                                    │
│  AuthContext fetches profile + role                          │
│         ↓                                                    │
│  Sidebar filters tabs by tabPermissions[role]                │
└─────────────────────────────────────────────────────────────┘
```

### Role Access Mapping
| Role | Level | Key Access |
|------|-------|------------|
| admin | 0 | Full system access, Admin Dashboard |
| business_line_manager | 1 | All dashboards, Role Overview |
| operation_manager | 2 | All dashboards, Role Overview |
| team_leader | 3 | Team data, Conformance, Leadership |
| quality | 3 | Full floor visibility, SharePoint |
| agent | 5 | Own data only, limited tabs |
| trainee | 5 | Own data only, learning tools |

---

## Files Involved (No Changes Needed)

| File | Status | Purpose |
|------|--------|---------|
| `src/pages/AdminLogin.tsx` | ✅ Correct | Redirects to `/` after login |
| `src/pages/Auth.tsx` | ✅ Correct | CRM name lookup + login |
| `src/contexts/AuthContext.tsx` | ✅ Correct | Fetches profile + role |
| `src/components/layout/AppSidebar.tsx` | ✅ Correct | Role-based tab filtering |
| `supabase/functions/admin-key-login/index.ts` | ✅ Correct | Admin key validation |
| `supabase/functions/create-user-credentials/index.ts` | ✅ Correct | Creates user + profile + role |

---

## Summary

The admin login flow and credential-role linking are correctly implemented:

1. **Admin Login**: Key `admin4` → validates → creates session → redirects to dashboard
2. **Credential Creation**: Creates auth user → profile (auto via trigger) → role assignment
3. **Role Access**: AuthContext loads role → sidebar filters by `tabPermissions`

**One database fix needed**: Populate `role_hierarchy` table for RLS functions to work properly.
