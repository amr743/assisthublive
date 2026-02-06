

# Credentials Management Operating System

## Overview

Build a centralized backend-integrated credentials management system that:
- Generates user credentials exclusively for the **@assisthub.live** domain
- Integrates with the existing action permission system
- Syncs with the organizational hierarchy
- Provides full audit trail of credential operations
- Manages user access lifecycle (create, reset, deactivate)

---

## Current State Analysis

### What Exists
- **CreateCredentialsDialog**: Currently requires @gmail.com emails
- **AdminCredentialsManager**: Manages admin-specific credentials (references @51talk.com)
- **create-user-credentials Edge Function**: Creates users with Gmail validation
- **Action Permission System**: 47+ actions defined with role-based access
- **Organization Hierarchy**: 13 roles with levels 0-5

### Changes Required
1. Replace @gmail.com domain with @assisthub.live
2. Auto-generate system emails from CRM names
3. Create a dedicated Credentials Operating System component
4. Add new action codes for credential management
5. Build credential lifecycle management (create, reset, revoke)

---

## Architecture

```text
┌──────────────────────────────────────────────────────────────────────────┐
│                  CREDENTIALS MANAGEMENT OPERATING SYSTEM                  │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Frontend Layer                                                          │
│  ┌─────────────────────┐     ┌─────────────────────┐                    │
│  │ CredentialsManager  │────▶│ useActionAccess()   │                    │
│  │ Component           │     │ (permission check)  │                    │
│  └─────────────────────┘     └─────────────────────┘                    │
│           │                            │                                 │
│           ▼                            ▼                                 │
│  ┌──────────────────────────────────────────────────┐                   │
│  │            Edge Functions Layer                   │                   │
│  │  - create-user-credentials                        │                   │
│  │  - reset-user-credentials                         │                   │
│  │  - revoke-user-access                             │                   │
│  └──────────────────────────────────────────────────┘                   │
│           │                            │                                 │
│           ▼                            ▼                                 │
│  ┌─────────────────────┐     ┌─────────────────────┐                    │
│  │  Database Layer     │     │  Audit Logging      │                    │
│  │  - profiles         │     │  - admin_audit_log  │                    │
│  │  - user_roles       │     │  - credential_logs  │                    │
│  │  - credential_logs  │     │                     │                    │
│  └─────────────────────┘     └─────────────────────┘                    │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## Email Domain Strategy

### New Domain: @assisthub.live

**Email Generation Logic:**
```text
CRM Name → System Email
---------------------------------
EGLP-johndoe → johndoe@assisthub.live
EGSS-allam   → allam@assisthub.live
EG-ADM       → adm@assisthub.live
```

**Email Fields in profiles table:**
| Field | Purpose |
|-------|---------|
| `email` | System login email (@assisthub.live) - used for Supabase Auth |
| `gmail_email` | Personal Gmail for notifications (optional) |
| `recovery_email` | Backup recovery email (optional) |

---

## Database Changes

### New Table: credential_logs

Track all credential operations for audit and compliance:

```sql
CREATE TABLE public.credential_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action_type text NOT NULL, -- 'create', 'reset', 'revoke', 'reactivate'
  performed_by uuid NOT NULL,
  target_email text NOT NULL,
  target_crm_name text,
  target_role app_role,
  details jsonb DEFAULT '{}',
  ip_address text,
  created_at timestamptz DEFAULT now()
);

-- RLS Policies
ALTER TABLE public.credential_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all credential logs"
ON public.credential_logs FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert credential logs"
ON public.credential_logs FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
```

### New Action Codes

Add to system_actions table:

| Action Code | Name | Category | Dangerous |
|-------------|------|----------|-----------|
| `credentials.create` | Create User Credentials | credentials_management | No |
| `credentials.reset_password` | Reset User Password | credentials_management | No |
| `credentials.revoke` | Revoke User Access | credentials_management | Yes |
| `credentials.reactivate` | Reactivate User | credentials_management | No |
| `credentials.view_logs` | View Credential Logs | credentials_management | No |
| `credentials.bulk_create` | Bulk Create Credentials | credentials_management | No |

---

## Implementation

### Phase 1: Database Schema

**SQL Migration:**
```sql
-- Create credential_logs table
CREATE TABLE IF NOT EXISTS public.credential_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action_type text NOT NULL CHECK (action_type IN ('create', 'reset', 'revoke', 'reactivate')),
  performed_by uuid NOT NULL,
  target_email text NOT NULL,
  target_crm_name text,
  target_role text,
  details jsonb DEFAULT '{}',
  ip_address text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.credential_logs ENABLE ROW LEVEL SECURITY;

-- Register new actions
INSERT INTO public.system_actions (action_code, action_name, category, description, requires_confirmation, is_dangerous)
VALUES 
  ('credentials.create', 'Create User Credentials', 'credentials_management', 'Create new user account with credentials', false, false),
  ('credentials.reset_password', 'Reset User Password', 'credentials_management', 'Reset user password and send new credentials', false, false),
  ('credentials.revoke', 'Revoke User Access', 'credentials_management', 'Deactivate user account and revoke access', true, true),
  ('credentials.reactivate', 'Reactivate User', 'credentials_management', 'Reactivate previously deactivated user', true, false),
  ('credentials.view_logs', 'View Credential Logs', 'credentials_management', 'View credential operation history', false, false),
  ('credentials.bulk_create', 'Bulk Create Credentials', 'credentials_management', 'Create multiple user accounts at once', true, false)
ON CONFLICT (action_code) DO NOTHING;

-- Assign permissions (admin only by default)
INSERT INTO public.action_permissions (action_id, role, can_execute, scope_type)
SELECT sa.id, 'admin', true, 'all'
FROM public.system_actions sa
WHERE sa.category = 'credentials_management'
ON CONFLICT DO NOTHING;
```

### Phase 2: Update Edge Function

**Modified create-user-credentials/index.ts:**

Key changes:
1. Replace Gmail validation with @assisthub.live domain
2. Auto-generate email from CRM name if not provided
3. Log to credential_logs table
4. Update email templates with new domain

```typescript
// Domain validation
const VALID_DOMAIN = '@assisthub.live';

function generateSystemEmail(crmName: string): string {
  // Extract username from CRM name (e.g., EGLP-johndoe → johndoe)
  const parts = crmName.split('-');
  const username = parts.length > 1 ? parts.slice(1).join('-') : crmName;
  return `${username.toLowerCase()}${VALID_DOMAIN}`;
}

function isValidSystemEmail(email: string): boolean {
  return email.toLowerCase().endsWith(VALID_DOMAIN);
}
```

### Phase 3: Frontend Component

**New Component: CredentialsOperatingSystem.tsx**

Features:
- Dashboard with credential statistics
- Create single/bulk credentials
- Password reset workflow
- Access revocation with confirmation
- Credential logs viewer
- Export credentials report

**Tab Structure:**
| Tab | Description |
|-----|-------------|
| Create | Single user credential creation |
| Bulk Import | CSV/Excel import for multiple users |
| Password Reset | Search and reset user passwords |
| Access Control | Revoke/reactivate user access |
| Logs | View all credential operations |

### Phase 4: Integration Points

**Update Existing Components:**

1. **CreateCredentialsDialog.tsx**
   - Replace Gmail validation with @assisthub.live
   - Auto-generate email from CRM name
   - Update placeholder text and labels

2. **AdminCredentialsManager.tsx**
   - Update references from @51talk.com to @assisthub.live
   - Integrate with new credential_logs table

3. **Auth.tsx**
   - Update example placeholder to show @assisthub.live
   - Update help text

---

## User Flow

### Creating New User Credentials

```text
1. Admin enters Employee Name + CRM Name + Role
2. System auto-generates: johndoe@assisthub.live
3. System generates 16-char temp password
4. User created in Supabase Auth
5. Profile + Role created in database
6. Action logged to credential_logs
7. Credentials displayed (copy functionality)
8. Optional: Send via personal Gmail if provided
```

### Password Reset Flow

```text
1. Admin searches for user by CRM name or email
2. Admin clicks "Reset Password"
3. Confirmation dialog shown (action requires confirmation)
4. New 16-char temp password generated
5. Password updated in Supabase Auth
6. must_reset_password flag set to true
7. Action logged to credential_logs
8. New password displayed to admin
```

### Access Revocation Flow

```text
1. Admin selects user to revoke
2. Warning dialog shown (action is dangerous)
3. Admin confirms revocation
4. User's is_active set to false
5. User's session invalidated
6. Action logged to credential_logs
7. Audit log entry created
```

---

## Files to Create/Modify

| File | Action | Purpose |
|------|--------|---------|
| Database Migration | Create | Add credential_logs table, new actions |
| `supabase/functions/create-user-credentials/index.ts` | Modify | Use @assisthub.live domain |
| `src/components/credentials/CredentialsOperatingSystem.tsx` | Create | Main credentials management UI |
| `src/components/credentials/CreateCredentialForm.tsx` | Create | Single user creation form |
| `src/components/credentials/BulkCredentialImport.tsx` | Create | CSV/Excel bulk import |
| `src/components/credentials/CredentialLogsViewer.tsx` | Create | View operation history |
| `src/components/credentials/PasswordResetPanel.tsx` | Create | Password reset interface |
| `src/hooks/useActionAccess.ts` | Modify | Add new credential action codes |
| `src/components/role-overview/CreateCredentialsDialog.tsx` | Modify | Update domain validation |
| `src/pages/AdminDashboard.tsx` | Modify | Add Credentials OS tab |

---

## Security Considerations

1. **Domain Restriction**: Only @assisthub.live emails accepted
2. **Action Permissions**: All credential actions require admin role
3. **Confirmation Dialogs**: Dangerous actions require explicit confirmation
4. **Audit Trail**: Every credential operation logged with performer ID
5. **Password Security**: 16-char passwords with uppercase, lowercase, numbers, special chars
6. **Session Invalidation**: Revoked users automatically logged out

---

## Technical Details

### Email Generation Algorithm
```typescript
function generateSystemEmail(crmName: string): string {
  // Remove prefix (EGLP-, EGSS-, EG-, etc.)
  const prefixPattern = /^[A-Z]{2,4}-/i;
  const username = crmName.replace(prefixPattern, '').toLowerCase();
  
  // Sanitize: remove special chars, replace spaces with dots
  const sanitized = username
    .replace(/[^a-z0-9.-]/g, '')
    .replace(/\.+/g, '.');
  
  return `${sanitized}@assisthub.live`;
}
```

### Password Generation
```typescript
function generateSecurePassword(length = 16): string {
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const numbers = '0123456789';
  const special = '!@#$%^&*';
  
  // Ensure minimum requirements
  const password = [
    lowercase[random(lowercase.length)],
    uppercase[random(uppercase.length)],
    numbers[random(numbers.length)],
    special[random(special.length)],
    ...Array(length - 4).fill(0).map(() => 
      allChars[random(allChars.length)])
  ];
  
  return shuffle(password).join('');
}
```

---

## Testing Checklist

After implementation:
- [ ] Create user with auto-generated @assisthub.live email
- [ ] Verify user can login with CRM name + password
- [ ] Test password reset generates new credentials
- [ ] Verify credential_logs captures all operations
- [ ] Test access revocation logs out user immediately
- [ ] Confirm bulk import creates users correctly
- [ ] Verify action permission checks work properly
- [ ] Test dangerous action confirmation dialogs

---

## Summary

This plan creates a comprehensive **Credentials Management Operating System** that:

1. **Enforces @assisthub.live Domain**: All system emails use the company domain
2. **Auto-generates Emails**: CRM names automatically convert to system emails
3. **Integrates with Backend**: Uses the action permission system for access control
4. **Full Audit Trail**: Every operation logged to credential_logs table
5. **Organization-aware**: Respects the 13-level role hierarchy
6. **Secure by Default**: Strong passwords, confirmation dialogs, session management

