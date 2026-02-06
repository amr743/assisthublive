

# Remove Google Integrations and Unify @assisthub.live Credential System

## Overview

This plan removes all Google Workspace OAuth integrations (Gmail sidebar, Google Chat sidebar, Google OAuth sign-in, Google Drive backup, and all related edge functions/hooks/components) and consolidates the system around the existing @assisthub.live domain credential architecture. The credential generation flow already works correctly -- this plan cleans up the Google remnants and ensures the unified system is the sole authentication and communication channel.

## What Gets Removed

### Frontend Components (4 files to delete)
| File | Purpose |
|------|---------|
| `src/components/google/GoogleSidePanel.tsx` | Google Workspace side panel in header |
| `src/components/google/GoogleAuthButton.tsx` | Google connect/disconnect button |
| `src/components/google/GmailSidebar.tsx` | Gmail inbox sidebar |
| `src/components/google/GoogleChatSidebar.tsx` | Google Chat sidebar |

### Frontend Hooks (3 files to delete)
| File | Purpose |
|------|---------|
| `src/hooks/useGoogleAuth.ts` | Google OAuth status/connect/disconnect |
| `src/hooks/useGoogleMail.ts` | Gmail API proxy calls |
| `src/hooks/useGoogleChat.ts` | Google Chat API proxy calls |

### Pages (1 file to delete)
| File | Purpose |
|------|---------|
| `src/pages/GoogleCallback.tsx` | Google OAuth callback handler page |

### Edge Functions (4 folders to delete)
| Function | Purpose |
|----------|---------|
| `supabase/functions/google-auth/` | Google OAuth flow |
| `supabase/functions/google-chat-proxy/` | Google Chat API proxy |
| `supabase/functions/google-mail-proxy/` | Gmail API proxy |
| `supabase/functions/google-drive-backup/` | Google Drive backup operations |

## What Gets Updated

### 1. `src/App.tsx` -- Remove Google Callback Route

Remove the import for `GoogleCallback` and the route `/auth/callback/google`.

### 2. `src/components/layout/MainLayout.tsx` -- Remove Google Side Panel

Remove the `GoogleSidePanel` import and its usage in the header bar. The header will retain the user name, language toggle, and notification bell.

### 3. `src/pages/Auth.tsx` -- Remove Google Sign-In Button

- Remove the `handleGoogleSignIn` function and `googleLoading` state
- Remove the "Or continue with" separator and Google sign-in button
- Remove the `lovable` import (only used for Google OAuth)
- Remove the `approved_oauth_emails` query block
- Update the info alert to only mention CRM/password login
- Keep the login form (CRM name or email + password) as the sole authentication method

### 4. `src/hooks/useIntegrationStatus.ts` -- Remove Google Entries

Remove `google-auth`, `google-drive-backup`, `google-mail-proxy`, and `google-chat-proxy` from the `EDGE_FUNCTIONS` array.

### 5. `src/hooks/useBackendMetrics.ts` -- Remove Google Drive Backup Calls

Remove the `fetchBackupStatus`, `fetchBackups`, `createBackup`, and `restoreBackup` functions that call the `google-drive-backup` edge function. Replace with stubs or remove from the return object.

## Existing Credential System (Already Built -- No Changes Needed)

The following already works correctly and remains untouched:

### Credential Creation Flow
1. Admin opens Credentials OS -> "Create" tab
2. Fills in: Employee Name, CRM Name (username), Position, Role, Personal Gmail (optional), 51Talk Email (optional)
3. System auto-generates `@assisthub.live` email from CRM name (e.g., `EGLP-johndoe` becomes `johndoe@assisthub.live`)
4. Generates 16-character temporary password
5. Creates auth user, profile, and user_role records
6. Sends welcome email to personal Gmail (if provided) via Resend
7. Sets `must_reset_password = true` for first-login password change
8. Logs to `credential_logs` and `admin_audit_log`

### Role-Based Access (Already Implemented)
- `AuthContext.tsx` fetches the user's role from `user_roles` table on login
- `ProtectedRoute.tsx` redirects users to role-appropriate dashboards:
  - Admin -> `/admin`
  - RTA/Reporting -> `/metrics-dashboard`
  - All others -> `/` (main dashboard)
- `AppSidebar.tsx` shows/hides menu items based on role
- `useActionAccess.ts` checks granular action permissions via `can_perform_action` RPC
- All database tables enforce access via RLS policies using `has_role()` and `has_role_or_higher()` functions

### First-Login Password Reset (Already Implemented)
- `ProtectedRoute.tsx` checks `profile.must_reset_password`
- Shows `PasswordResetDialog` requiring password change before access
- Updates `must_reset_password = false` after successful change

## Database Considerations

The `user_google_tokens` and `approved_oauth_emails` tables will remain in the database but become unused. No migration is needed since:
- `user_google_tokens` has a RESTRICTIVE RLS policy (`USING (false)`) blocking all access
- `approved_oauth_emails` is only referenced in the Auth page's Google sign-in flow being removed
- The `google_activity_log` table can remain for historical reference

These tables can be dropped in a future cleanup migration if desired.

## Summary of Changes

| Action | Files |
|--------|-------|
| **Delete** | 12 files (4 components, 3 hooks, 1 page, 4 edge function folders) |
| **Edit** | 5 files (`App.tsx`, `MainLayout.tsx`, `Auth.tsx`, `useIntegrationStatus.ts`, `useBackendMetrics.ts`) |
| **No change** | Credential creation, role-based routing, action permissions, first-login reset -- all already functional |

## End Result

After this cleanup:
- The **only** way to access the system is via CRM Name/Email + Password login at `/auth`
- Admins create all accounts via the Credentials OS, generating `@assisthub.live` emails
- Users receive credentials via welcome email to their personal Gmail
- Role-based access automatically routes users to the correct dashboard
- All actions are governed by the existing permission system (`system_actions` + `action_permissions`)
- The system operates as a unified, self-contained operating system without external OAuth dependencies

