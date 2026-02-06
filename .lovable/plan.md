
# Admin Password Regeneration with Email Notification and System Sync

## Problem Analysis

The current implementation has the following gaps:

| Component | Current State | Issue |
|-----------|--------------|-------|
| `CredentialsOperatingSystem.tsx` | 5 tabs (Create, Bulk, Reset, Access, Logs) | Missing "Requests" tab for password reset approval workflow |
| `PasswordResetRequestsPanel.tsx` | Calls `create-user-credentials` with wrong params | Uses `email/name/crm_name` but function expects `employeeName/crmName` |
| Email Notification | Only notifies admins of requests | No automatic email to user after approval with new password |
| `credential_logs` | Logs basic actions | Missing `password_reset_approved` and `password_reset_denied` types |
| Admin Audit Log | Logs some actions | Missing complete audit trail for request workflow |

## Solution Architecture

```text
┌─────────────────────────────────────────────────────────────────────────────────┐
│                    ADMIN PASSWORD REGENERATION FLOW                              │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                 │
│  ┌──────────────────┐     ┌──────────────────┐     ┌──────────────────┐        │
│  │ ADMIN DASHBOARD  │     │  CREDENTIALS OS  │     │  PASSWORD RESET  │        │
│  │ Quick Action     │────►│  Requests Tab    │────►│  Requests Panel  │        │
│  │ "Reset Password" │     │  (NEW)           │     │  with Approve    │        │
│  └──────────────────┘     └──────────────────┘     └────────┬─────────┘        │
│                                                              │                  │
│                                    ┌─────────────────────────┘                  │
│                                    ▼                                            │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │                         APPROVAL WORKFLOW                                │   │
│  ├─────────────────────────────────────────────────────────────────────────┤   │
│  │  1. Admin clicks "Approve" on pending request                           │   │
│  │  2. Update password_reset_requests status to 'approved'                 │   │
│  │  3. Call create-user-credentials with correct params                    │   │
│  │  4. Function generates 16-char temp password                            │   │
│  │  5. Update auth.users password                                          │   │
│  │  6. Set profiles.must_reset_password = true                             │   │
│  │  7. Send email to user's gmail_email with new credentials               │   │
│  │  8. Log to credential_logs (action: 'password_reset_approved')          │   │
│  │  9. Log to admin_audit_log (action: 'approve_password_reset')           │   │
│  │  10. Show success with new password (one-time display)                  │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │                    DIRECT ADMIN PASSWORD RESET                           │   │
│  ├─────────────────────────────────────────────────────────────────────────┤   │
│  │  Admin can also reset any user's password directly from:                 │   │
│  │  • Password Reset tab (search user → click Reset)                        │   │
│  │  • User Profile Editor (edit user → Reset Password button)               │   │
│  │                                                                          │   │
│  │  Same flow: Generate → Update → Email → Log                              │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────┘
```

## Implementation Steps

### Step 1: Add "Requests" Tab to Credentials Operating System

Update `src/components/credentials/CredentialsOperatingSystem.tsx`:
- Add new action code check for `CREDENTIALS_APPROVE_RESET`
- Add 6th tab "Requests" with pending request count badge
- Import and render `PasswordResetRequestsPanel` component

```tsx
// New tab in TabsList (after Logs tab)
{canDo(ActionCodes.CREDENTIALS_RESET_PASSWORD) && (
  <TabsTrigger value="requests" className="flex items-center gap-2">
    <KeyRound className="h-4 w-4" />
    Requests
    {pendingCount > 0 && <Badge variant="destructive">{pendingCount}</Badge>}
  </TabsTrigger>
)}
```

### Step 2: Fix PasswordResetRequestsPanel Approval Logic

Update `src/components/credentials/PasswordResetRequestsPanel.tsx`:

**Current (broken):**
```tsx
await supabase.functions.invoke('create-user-credentials', {
  body: {
    email: selectedRequest.user_profile?.email,  // Wrong param name
    name: selectedRequest.user_profile?.name,    // Wrong param name
    // ...
  },
});
```

**Fixed:**
```tsx
await supabase.functions.invoke('create-user-credentials', {
  body: {
    employeeName: selectedRequest.user_profile?.name,
    crmName: selectedRequest.user_profile?.crm_name,
    role: existingRole,  // Get from user_roles table
    gmail: selectedRequest.user_profile?.gmail_email,
  },
});
```

### Step 3: Enhance Email Notification in create-user-credentials

The edge function already sends emails to gmail_email when provided. Ensure the approval flow passes the gmail_email correctly.

Update email template for password resets to be clearer:

```html
Subject: AssistHub - Your Password Has Been Reset

Your password reset request has been approved.
New credentials below - please change password on first login.

System Email: johndoe@assisthub.live
CRM Name: EGLP-johndoe
Temporary Password: XyZ@1234AbCd!@#$

Login: https://assisthublive.lovable.app/auth
```

### Step 4: Add Enhanced Logging

Update `src/components/credentials/PasswordResetRequestsPanel.tsx` to log approvals:

```tsx
// After successful password reset
await supabase.from('credential_logs').insert({
  action_type: 'password_reset_approved',
  performed_by: user.id,
  user_id: selectedRequest.user_id,
  target_email: selectedRequest.user_profile?.email,
  target_crm_name: selectedRequest.user_profile?.crm_name,
  details: {
    request_id: selectedRequest.id,
    reason: selectedRequest.reason,
    admin_notes: adminNotes,
  },
});

// Also log to admin_audit_log
await supabase.from('admin_audit_log').insert({
  admin_id: user.id,
  action_type: 'approve_password_reset',
  target_type: 'user',
  target_id: selectedRequest.user_id,
  target_details: {
    email: selectedRequest.user_profile?.email,
    crm_name: selectedRequest.user_profile?.crm_name,
    request_id: selectedRequest.id,
  },
});
```

### Step 5: Add Action Code for Approve Reset (Optional Enhancement)

Add new system action for explicit approve permission:

```sql
INSERT INTO system_actions (action_code, action_name, category, description, is_active)
VALUES ('credentials.approve_reset', 'Approve Password Reset Request', 'credentials_management', 'Approve or deny user password reset requests', true);

INSERT INTO action_permissions (action_id, role, can_execute, scope_type)
SELECT id, 'admin', true, 'all' FROM system_actions WHERE action_code = 'credentials.approve_reset';
```

## Files to Modify

| File | Changes |
|------|---------|
| `src/components/credentials/CredentialsOperatingSystem.tsx` | Add "Requests" tab with badge counter |
| `src/components/credentials/PasswordResetRequestsPanel.tsx` | Fix function call params, add comprehensive logging |
| `src/components/credentials/CredentialLogsViewer.tsx` | Add `password_reset_approved` and `password_reset_denied` action types |
| `src/hooks/useActionAccess.ts` | Add `CREDENTIALS_APPROVE_RESET` constant |

## Database Changes (Optional)

Add new action type tracking:

```sql
-- Update CredentialLogsViewer to recognize new action types
-- No schema change needed - action_type is TEXT field
```

## Workflow After Implementation

### User-Initiated Password Reset:
1. User submits request via Settings page
2. Admin receives email notification
3. Admin opens Credentials OS → Requests tab
4. Admin reviews and clicks "Approve"
5. System generates new 16-char password
6. Email sent to user's gmail_email
7. User logs in with temp password
8. System forces password change on first login

### Direct Admin Password Reset:
1. Admin opens Credentials OS → Password Reset tab
2. Admin searches for user by name/email/CRM
3. Admin clicks "Reset" button
4. Confirmation dialog shown
5. System generates new password
6. Email sent to user's gmail_email (if configured)
7. New credentials shown (one-time display)
8. User must change password on first login

## Security Considerations

1. **Authorization**: Only admins can approve/reset passwords (verified via `can_perform_action` RPC)
2. **Audit Trail**: All actions logged to `credential_logs` AND `admin_audit_log`
3. **Password Strength**: 16-char with uppercase, lowercase, numbers, special chars
4. **Force Reset**: `must_reset_password` flag ensures users change temp password
5. **Email Security**: Credentials only sent to verified gmail_email

## Summary

This implementation ensures:
1. Admins can reset passwords for any user at any time
2. Automatic email notification with new credentials to user's gmail
3. Complete audit trail in credential_logs and admin_audit_log
4. All system actions synchronized with action permissions
5. Clear UI workflow through Credentials OS tabs
