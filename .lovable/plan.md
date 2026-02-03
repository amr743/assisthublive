
# Admin Temporary Password Generation & Integration Plan

## Overview

This plan creates a secure system for generating and managing temporary passwords for the two primary administrators (Allam Rafat and Amr Wael), integrated with the backend database and authentication flow.

---

## Current System State

| Admin | Email | CRM Name | Phone | Admin Key |
|-------|-------|----------|-------|-----------|
| Allam Rafat | allam@51talk.com | EGSS-allam | +201210877426 | admin-ce42ce6e |
| Amr Wael | amrwael@51talk.com | EG-ADM | +201211814972 | admin-508ffdc5 |

Both admins exist in the database with `must_reset_password = true`, but need fresh temporary passwords generated.

---

## Implementation Approach

### Phase 1: Create Password Generation Edge Function

**New File: `supabase/functions/generate-admin-password/index.ts`**

This function will:
- Accept an admin user ID or email
- Validate the requesting user has admin privileges
- Generate a new secure temporary password
- Update the user's password in auth.users
- Set `must_reset_password = true` in profiles
- Return the temporary password (one-time display)

```text
Request Flow:
Admin clicks "Generate Password" → Edge Function →
  1. Validates admin authorization
  2. Generates 16-char secure password
  3. Updates auth.users password
  4. Sets must_reset_password = true
  5. Returns { success: true, temporaryPassword: "..." }
```

### Phase 2: Admin Credentials Management UI

**New Component: `src/components/role-overview/AdminCredentialsManager.tsx`**

Features:
- Lists the two admin users with their details
- "Generate Temporary Password" button for each admin
- Displays generated password with copy-to-clipboard
- Warning that password is shown only once
- Shows admin key (masked, with reveal option)

**UI Layout:**
```text
┌─────────────────────────────────────────────────────────┐
│ 👑 Admin Credentials Management                         │
├─────────────────────────────────────────────────────────┤
│                                                         │
│ ┌───────────────────────────────────────────────────┐  │
│ │ Allam Rafat                                        │  │
│ │ Email: allam@51talk.com                            │  │
│ │ CRM: EGSS-allam                                    │  │
│ │ Phone: +201210877426                               │  │
│ │ Admin Key: admin-ce42**** [Reveal]                 │  │
│ │                                                    │  │
│ │ [🔑 Generate Temp Password]  [📋 Reset Admin Key]  │  │
│ └───────────────────────────────────────────────────┘  │
│                                                         │
│ ┌───────────────────────────────────────────────────┐  │
│ │ Amr Wael                                           │  │
│ │ Email: amrwael@51talk.com                          │  │
│ │ CRM: EG-ADM                                        │  │
│ │ Phone: +201211814972                               │  │
│ │ Admin Key: admin-508f**** [Reveal]                 │  │
│ │                                                    │  │
│ │ [🔑 Generate Temp Password]  [📋 Reset Admin Key]  │  │
│ └───────────────────────────────────────────────────┘  │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### Phase 3: Integration with RoleOverview

**Modify: `src/pages/RoleOverview.tsx`**

Add new tab "Admin Management" visible only to admins:
- Shows AdminCredentialsManager component
- Lists both admin accounts
- Provides password generation functionality

### Phase 4: Seed Admin Users Trigger

**Add button to trigger `seed-admin-users` function:**

This will:
1. Generate fresh temporary passwords for both admins
2. Create/update their admin keys
3. Display all credentials in a secure dialog

---

## Files to Create

| File | Purpose |
|------|---------|
| `supabase/functions/generate-admin-password/index.ts` | Generate temporary password for specific admin |
| `src/components/role-overview/AdminCredentialsManager.tsx` | UI for managing admin credentials |

## Files to Modify

| File | Changes |
|------|---------|
| `src/pages/RoleOverview.tsx` | Add "Admin Management" tab |
| `supabase/config.toml` | Register new edge function |

---

## Edge Function: generate-admin-password

```typescript
// Pseudocode
serve(async (req) => {
  // 1. Authenticate request (require admin role)
  const auth = await authenticateRequest(req);
  if (!authorized as admin) return 403;

  // 2. Get target user ID from request
  const { targetUserId } = await req.json();

  // 3. Verify target is an admin
  const { data: targetRole } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', targetUserId)
    .single();
  
  if (targetRole?.role !== 'admin') {
    return error("Can only generate passwords for admin users");
  }

  // 4. Generate secure password
  const temporaryPassword = generateSecurePassword(16);

  // 5. Update auth.users
  await supabaseAdmin.auth.admin.updateUserById(targetUserId, {
    password: temporaryPassword
  });

  // 6. Set must_reset_password flag
  await supabaseAdmin
    .from('profiles')
    .update({ must_reset_password: true })
    .eq('user_id', targetUserId);

  // 7. Return credentials
  return { success: true, temporaryPassword };
});
```

---

## Security Considerations

1. **Access Control**: Only admins can generate passwords for other admins
2. **One-Time Display**: Temporary passwords shown only once, never stored in plaintext
3. **Forced Reset**: `must_reset_password = true` ensures OTP verification on next login
4. **Audit Logging**: Log all password generation events with timestamps and actor IDs

---

## Login Flow After Implementation

```text
1. Admin gets temporary password (via UI or shared securely)
2. Admin navigates to /admin-login
3. Admin enters admin key → validates → prompts for credentials
4. Admin enters email + temporary password
5. System detects must_reset_password = true
6. OTP sent to @51talk.com email
7. Admin verifies OTP
8. Admin sets new permanent password
9. must_reset_password set to false
10. Admin logged into dashboard
```

---

## Deliverables

1. **New edge function** `generate-admin-password` for on-demand password generation
2. **AdminCredentialsManager component** with clean UI for credential management  
3. **Updated RoleOverview** with Admin Management tab
4. **Initial passwords generated** for both Allam Rafat and Amr Wael
5. **Integration tested** end-to-end from password generation to first login

---

## Post-Implementation: Sharing Credentials

After implementation, the credentials will be:

**Allam Rafat:**
- Email: allam@51talk.com
- CRM: EGSS-allam
- Admin Key: admin-ce42ce6e (or new if regenerated)
- Temporary Password: [Generated on demand]

**Amr Wael:**
- Email: amrwael@51talk.com  
- CRM: EG-ADM
- Admin Key: admin-508ffdc5 (or new if regenerated)
- Temporary Password: [Generated on demand]

Both admins will be required to:
1. Use admin key at /admin-login
2. Enter email + temporary password
3. Verify identity via OTP to @51talk.com
4. Set new permanent password
