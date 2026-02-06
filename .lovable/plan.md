
# Complete User Deletion for Revoked Credentials

## Problem Summary

Currently, when an admin "revokes" a user's credentials in the Access Control panel:
- The system only sets `is_active = false` on the profile
- The user still exists in auth.users
- The profile and user_roles records remain in the database
- Users could potentially be reactivated

The user wants **complete deletion** from the system when credentials are revoked.

## Current State Analysis

| Component | Current Behavior | Desired Behavior |
|-----------|-----------------|------------------|
| `AccessControlPanel.tsx` | Sets `is_active = false` | Call `delete-user` edge function |
| `delete-user` edge function | Already exists and works | Use this for revocation |
| Logs | Logs to `credential_logs` | Log to both `credential_logs` and `admin_audit_log` |
| UI | Shows "Inactive Users" section | Remove inactive section (users are deleted, not deactivated) |
| Action codes | `CREDENTIALS_REVOKE` and `CREDENTIALS_REACTIVATE` | Keep `CREDENTIALS_REVOKE` as delete, remove reactivate option |

## Architecture Flow

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                    REVOKE = COMPLETE DELETION FLOW                          │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────────┐     ┌──────────────────┐     ┌──────────────────┐    │
│  │  ACCESS CONTROL  │     │   DELETE-USER    │     │  SYSTEM CLEANUP  │    │
│  │     PANEL        │────►│  EDGE FUNCTION   │────►│                  │    │
│  │  Click "Revoke"  │     │                  │     │  - user_roles    │    │
│  └──────────────────┘     └──────────────────┘     │  - profiles      │    │
│                                                     │  - auth.users    │    │
│                                                     └────────┬─────────┘    │
│                                                              │              │
│                                    ┌─────────────────────────┘              │
│                                    ▼                                        │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                         AUDIT TRAIL                                  │   │
│  ├─────────────────────────────────────────────────────────────────────┤   │
│  │  1. credential_logs: action_type = 'delete'                          │   │
│  │  2. admin_audit_log: action_type = 'delete_user'                     │   │
│  │  3. Details preserved: name, email, crm_name, role                   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Implementation Changes

### 1. Update AccessControlPanel.tsx

**Key Changes:**
- Replace profile update with `delete-user` edge function call
- Remove "Inactive Users" section (no longer needed)
- Remove "Reactivate" functionality
- Update confirmation dialog to clearly warn about permanent deletion
- Add deletion success/error handling
- Refresh user list after deletion

```tsx
// Before (lines 109-154)
const handleAccessAction = async () => {
  const { error } = await supabase
    .from('profiles')
    .update({ is_active: newStatus })
    .eq('user_id', selectedUser.user_id);
  // ...
};

// After
const handleRevokeAccess = async () => {
  const { data, error } = await supabase.functions.invoke('delete-user', {
    body: { targetUserId: selectedUser.user_id }
  });
  
  if (error || !data?.success) {
    toast.error(data?.message || 'Failed to delete user');
    return;
  }
  
  toast.success(`User ${selectedUser.name} has been permanently deleted`);
  setUsers(prev => prev.filter(u => u.user_id !== selectedUser.user_id));
};
```

### 2. Update CredentialLogsViewer.tsx

Add "delete" action type to the logs viewer:

```tsx
const ACTION_ICONS: Record<string, React.ReactNode> = {
  // ...existing
  delete: <Trash2 className="h-4 w-4 text-red-600" />,
};

const ACTION_LABELS: Record<string, string> = {
  // ...existing
  delete: 'Deleted',
};
```

### 3. Update useActionAccess.ts

Since reactivate is no longer possible, we should update the action codes:

```tsx
// Change CREDENTIALS_REVOKE description to indicate deletion
CREDENTIALS_DELETE: 'credentials.delete',  // Renamed for clarity
```

### 4. Update delete-user Edge Function

Enhance logging to also write to `credential_logs`:

```typescript
// After successful deletion, log to credential_logs
await supabaseAdmin.from('credential_logs').insert({
  user_id: targetUserId,
  action_type: 'delete',
  performed_by: adminUserId,
  target_email: targetProfile.email,
  target_crm_name: targetProfile.crm_name,
  target_role: targetRole?.role || 'unknown',
  details: {
    deleted_user_name: targetProfile.name,
    deleted_user_position: targetProfile.position,
    reason: 'Admin revoked credentials'
  }
});
```

### 5. Remove Reactivate Functionality

Since deleted users cannot be reactivated:
- Remove "Inactive Users" card section
- Remove reactivate dialog
- Remove `CREDENTIALS_REACTIVATE` action code usage
- Update UI to only show active users with delete option

## Files to Modify

| File | Changes |
|------|---------|
| `src/components/credentials/AccessControlPanel.tsx` | Replace update with delete-user call, remove inactive section |
| `src/components/credentials/CredentialLogsViewer.tsx` | Add 'delete' action type |
| `supabase/functions/delete-user/index.ts` | Add credential_logs entry |
| `src/hooks/useActionAccess.ts` | Add CREDENTIALS_DELETE constant |
| `src/components/credentials/CredentialsOperatingSystem.tsx` | Update tab permissions check |

## Updated UI Flow

### Before:
1. Admin clicks "Revoke" on active user
2. User marked as inactive (`is_active = false`)
3. User appears in "Inactive Users" section
4. Admin can click "Reactivate" to restore access

### After:
1. Admin clicks "Delete" on active user
2. Confirmation dialog warns: "This will permanently delete the user from the system"
3. Edge function removes from: `user_roles`, `profiles`, `auth.users`
4. Action logged to both `credential_logs` and `admin_audit_log`
5. User removed from list (cannot be recovered)

## Security Considerations

1. **Admin-only**: Only users with admin role can delete users
2. **Self-protection**: Admin cannot delete their own account
3. **Audit trail**: Complete record preserved in logs before deletion
4. **Confirmation required**: Dangerous action with clear warning

## Database Sync

The system already has:
- `credentials.revoke` action in `system_actions` table
- Admin permission for this action in `action_permissions`

We'll rename to `credentials.delete` for clarity and update the permission check.

## Summary

This implementation:
1. Changes "Revoke" to "Delete" for complete user removal
2. Uses existing `delete-user` edge function
3. Removes reactivation option (deleted = permanent)
4. Logs to both `credential_logs` and `admin_audit_log`
5. Updates UI to reflect permanent deletion behavior
6. Maintains security with admin-only access and confirmation dialogs
