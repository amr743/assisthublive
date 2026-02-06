
# Enhanced Credentials Management Operating System

## Overview

This plan implements a comprehensive credentials management system that:
- Preserves existing Gmail and 51talk emails while creating @assisthub.live accounts
- Adds bulk user import from CSV/Excel
- Implements first-login mandatory password change
- Sends welcome credentials to users' personal Gmail addresses
- Integrates with the action permission system for access control

---

## Current State

### What Already Exists
- `profiles` table with: `email` (system), `gmail_email`, `fiftyone_email`, `recovery_email`, `must_reset_password`
- `create-user-credentials` edge function with @assisthub.live domain
- `CredentialsOperatingSystem` with Create, Password Reset, Access Control, and Logs tabs
- `update-user-password` edge function for password changes
- `credential_logs` table for audit trail
- Action permission system with credentials action codes

### Gaps to Address
1. First-login password change enforcement on Auth page
2. Bulk import functionality for CSV/Excel
3. Enhanced welcome email with proper templates
4. 51talk email preservation during credential creation
5. Clear separation of login email vs notification email

---

## Architecture

```text
+------------------------------------------------------------------+
|                  CREDENTIALS MANAGEMENT FLOW                       |
+------------------------------------------------------------------+
|                                                                   |
|  Admin Creates Credentials                                        |
|  +-----------------------+                                        |
|  | CreateCredentialForm  |                                        |
|  | - Employee Name       |                                        |
|  | - CRM Name           |------> Auto-generate @assisthub.live   |
|  | - Gmail (optional)    |       email for login                  |
|  | - 51talk Email (opt)  |                                        |
|  | - Role               |                                         |
|  +-----------------------+                                        |
|           |                                                       |
|           v                                                       |
|  +---------------------------+                                    |
|  | Edge Function:            |                                    |
|  | create-user-credentials   |                                    |
|  | - Create Supabase Auth    |                                    |
|  | - Create Profile with all |                                    |
|  |   email fields preserved  |                                    |
|  | - Create User Role        |                                    |
|  | - Set must_reset_password |                                    |
|  | - Log to credential_logs  |                                    |
|  | - Send welcome email      |                                    |
|  +---------------------------+                                    |
|           |                                                       |
|           v                                                       |
|  +---------------------------+                                    |
|  | User First Login          |                                    |
|  | - Login with CRM + temp   |                                    |
|  |   password                |                                    |
|  | - Detect must_reset_pass  |                                    |
|  | - Force password change   |                                    |
|  | - Update password via     |                                    |
|  |   update-user-password    |                                    |
|  | - Clear flag + redirect   |                                    |
|  +---------------------------+                                    |
|                                                                   |
+-------------------------------------------------------------------+
```

---

## Implementation Plan

### Phase 1: Database Updates

Add column for tracking original 51talk email during migration (if not already handling it properly):

```sql
-- No schema changes needed - profiles table already has:
-- email: @assisthub.live system login email
-- gmail_email: personal Gmail for notifications
-- fiftyone_email: legacy 51talk email
-- must_reset_password: flag for first login
```

### Phase 2: Update Create Credential Form

Update `CreateCredentialForm.tsx` to include 51talk email field and preserve all email types:

**New Fields:**
- Employee Name (required)
- CRM Name (required) - auto-generates @assisthub.live email
- Personal Gmail (optional) - for welcome email and notifications
- 51Talk Email (optional) - preserved for reference
- Position (optional)
- Role (required)
- Phone Number (optional)

**System Email Preview:**
Show real-time preview of generated @assisthub.live email from CRM name

### Phase 3: Update Edge Function

Enhance `create-user-credentials` to:
1. Accept and store `fiftyoneEmail` parameter
2. Generate improved HTML welcome email template
3. Send credentials to personal Gmail if provided
4. Include login URL, system email, CRM name, and temporary password

### Phase 4: First-Login Password Change Flow

Update `Auth.tsx` to:
1. After successful login, check `profile.must_reset_password`
2. If true, show password change dialog instead of redirecting
3. Enforce password requirements (8+ chars, upper, lower, number, special)
4. Call `update-user-password` edge function
5. Clear the flag and redirect to appropriate dashboard

### Phase 5: Bulk Import Component

Create `BulkCredentialImport.tsx` for CSV/Excel import:

**CSV Format:**
```csv
employee_name,crm_name,role,gmail,fiftyone_email,position,phone_number
John Doe,EGLP-johndoe,agent,john@gmail.com,john@51talk.com,Customer Manager,+1234567890
```

**Features:**
- File upload (CSV/Excel)
- Preview imported data in table
- Validation before import
- Progress indicator during batch creation
- Results summary with success/failure count
- Export failed rows for retry

### Phase 6: Enhanced Credential Logs Viewer

Update `CredentialLogsViewer.tsx` with:
- Date range filtering
- Action type filtering (create, reset, revoke, reactivate)
- Search by target user
- Export to CSV
- Statistics summary cards

---

## File Changes

| File | Action | Purpose |
|------|--------|---------|
| `src/components/credentials/CreateCredentialForm.tsx` | Modify | Add 51talk email field, improve UX |
| `src/components/credentials/BulkCredentialImport.tsx` | Create | CSV/Excel bulk import |
| `src/components/credentials/CredentialsOperatingSystem.tsx` | Modify | Add Bulk Import tab |
| `src/components/credentials/CredentialLogsViewer.tsx` | Modify | Add filtering, export, stats |
| `src/pages/Auth.tsx` | Modify | Add first-login password change dialog |
| `supabase/functions/create-user-credentials/index.ts` | Modify | Handle 51talk email, improve welcome email |

---

## Technical Details

### Email Field Mapping

| Field | Purpose | Used For |
|-------|---------|----------|
| `email` | System login email (@assisthub.live) | Supabase Auth, login |
| `gmail_email` | Personal Gmail | Welcome email, notifications |
| `fiftyone_email` | Legacy 51talk email | Reference, migration tracking |
| `recovery_email` | Backup recovery | Account recovery |

### Password Change Dialog on First Login

```text
User logs in with temp password
        |
        v
Auth.tsx fetches profile
        |
        v
Check must_reset_password === true?
        |
    +---+---+
    |       |
   Yes      No
    |       |
    v       v
Show Password   Redirect to
Change Dialog   Dashboard
    |
    v
User enters new password
(validated: 8+ chars, mixed case, number, special)
    |
    v
Call update-user-password edge function
    |
    v
Clear must_reset_password flag
    |
    v
Redirect to role-based dashboard
```

### Welcome Email Template

```html
Subject: Welcome to AssistHub - Your Login Credentials

Hi [Employee Name],

Your AssistHub account has been created. Here are your login credentials:

Login URL: https://assisthublive.lovable.app/auth
System Email: [generated]@assisthub.live
CRM Name (Username): [CRM_NAME]
Temporary Password: [TEMP_PASSWORD]

IMPORTANT: You will be required to change your password on first login.

Password Requirements:
- At least 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number
- At least one special character (!@#$%^&*)

Need help? Contact your Team Leader or Admin.

51Talk AssistHub Team
```

### Bulk Import Processing

1. Parse CSV/Excel file using PapaParse
2. Validate each row:
   - Required: employee_name, crm_name, role
   - Validate role is in allowed list
   - Check CRM name format
   - Validate Gmail format if provided
3. Show preview table with validation status
4. Process imports sequentially (avoid rate limits)
5. Log results to credential_logs
6. Show summary: X created, Y failed, Z skipped

---

## Security Considerations

1. **Admin-Only Access**: All credential operations require admin role via action permissions
2. **Password Security**: 16-character random passwords with complexity requirements
3. **Email Domain Lock**: Only @assisthub.live emails for system login
4. **Audit Trail**: Every operation logged to credential_logs with performer ID
5. **First-Login Enforcement**: must_reset_password flag enforced on frontend
6. **Rate Limiting**: Bulk imports process sequentially with delays

---

## Testing Checklist

After implementation:
- [ ] Create single user with all email fields
- [ ] Verify welcome email sent to personal Gmail
- [ ] Test first-login password change flow
- [ ] Verify user redirected to dashboard after password change
- [ ] Test bulk import with valid CSV
- [ ] Test bulk import with validation errors
- [ ] Verify credential logs show all operations
- [ ] Test access revocation and reactivation
- [ ] Verify existing Gmail/51talk emails preserved on profile
- [ ] Test login with CRM name and new password

---

## Summary

This implementation enhances the Credentials Management Operating System to:

1. **Preserve Email History**: Gmail and 51talk emails stored on profile alongside system @assisthub.live email
2. **Streamlined Onboarding**: Admin creates credentials, system emails welcome message to user's Gmail
3. **Secure First Login**: Mandatory password change on first login
4. **Bulk Operations**: CSV/Excel import for mass user creation
5. **Complete Audit Trail**: All operations logged with performer and timestamp
6. **Role-Based Access**: Integrated with action permission system
