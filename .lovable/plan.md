
# Fix Authentication System and Integrate OAuth

## Current Issues Identified

### Issue 1: Email Mismatch (Root Cause of Login Failure)
The user **Amr Wael (EG-ADM)** has conflicting email addresses:
- **Supabase Auth email**: `amrwael@51talk.com`
- **Profile gmail_email**: `amrwaelcmtl3@gmail.com`

The login flow in `Auth.tsx` looks up the CRM name and tries to authenticate using `gmail_email`, but Supabase Auth has the user registered with a different email (`amrwael@51talk.com`). This causes authentication to fail.

### Issue 2: Email Sending Domain
Resend requires a verified domain. The current sender `noreply@assisthubvo.lovable.app` may not be configured properly in Resend.

### Issue 3: OAuth Integration Request
User wants Google/Microsoft OAuth so admins can control which accounts can access the system.

---

## Technical Solution

### Phase 1: Fix Login Flow Logic
**Problem**: The `Auth.tsx` login flow uses `gmail_email` to authenticate, but existing users have different emails in Supabase Auth.

**Solution**: Modify login to use the actual Supabase Auth email (stored in `profiles.email`) for authentication, while keeping `gmail_email` for OTP/notification delivery only.

```typescript
// Current (broken):
email = profile.gmail_email || profile.email;

// Fixed:
// Use profile.email for authentication (matches Supabase Auth)
// Use gmail_email only for OTP/notification sending
email = profile.email;
```

### Phase 2: Reset Amr Wael's Password
Create an edge function call or database update to:
1. Generate a new temporary password for user `EG-ADM`
2. Update `must_reset_password = true`
3. Send the new credentials to his Gmail address

### Phase 3: Add Google OAuth Integration
Using Lovable Cloud's managed Google OAuth (no API key required):

1. Add Google Sign-In button to Auth page
2. Configure OAuth to work alongside CRM/password login
3. Create admin approval system - only admin-approved emails can access the system

**Database Changes:**
```sql
-- Table to track approved OAuth emails
CREATE TABLE approved_oauth_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  approved_by UUID NOT NULL REFERENCES auth.users(id),
  approved_at TIMESTAMPTZ DEFAULT now(),
  provider TEXT NOT NULL DEFAULT 'google',
  is_active BOOLEAN DEFAULT true
);

-- RLS: Only admins can manage
ALTER TABLE approved_oauth_emails ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage approved emails" ON approved_oauth_emails
  FOR ALL USING (has_role(auth.uid(), 'admin'));
```

### Phase 4: Fix OTP Email Sending
Update the `send-password-otp` function to:
1. Use Resend's default sender for unverified domains: `onboarding@resend.dev`
2. Or verify the `assisthubvo.lovable.app` domain in Resend

### Phase 5: Credential Creation Flow Update
Ensure new users created via `CreateCredentialsDialog` have:
- Gmail stored in both `email` (for Auth) AND `gmail_email` (for notifications)
- Consistent email throughout the system

---

## Files to Modify

| File | Change |
|------|--------|
| `src/pages/Auth.tsx` | Fix email lookup to use `profile.email` for auth; Add Google OAuth button |
| `supabase/functions/send-password-otp/index.ts` | Change Resend sender to verified address |
| `supabase/functions/create-user-credentials/index.ts` | Update sender address; Ensure email consistency |
| `src/components/role-overview/CreateCredentialsDialog.tsx` | Minor updates for clarity |
| New: `supabase/migrations/xxx.sql` | Create `approved_oauth_emails` table |
| New: `src/integrations/lovable/` | Configure Google OAuth via tool |

---

## Implementation Order

1. **Immediate Fix**: Update Resend sender address to working domain
2. **Fix Login**: Correct the email lookup in Auth.tsx
3. **Reset Admin Password**: Generate new credentials for Amr Wael
4. **Add OAuth Table**: Create admin approval system for OAuth
5. **Configure Google OAuth**: Use Lovable Cloud managed OAuth
6. **Test Full Flow**: Verify login, OTP, password reset all work

---

## Security Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    LOGIN OPTIONS                             │
├──────────────────────┬──────────────────────────────────────┤
│   CRM + Password     │        Google OAuth                   │
│   (existing users)   │   (admin-approved emails only)        │
├──────────────────────┴──────────────────────────────────────┤
│                 Supabase Auth                                │
├─────────────────────────────────────────────────────────────┤
│  profiles table (email, gmail_email for notifications)      │
│  approved_oauth_emails (admin controls who can OAuth)       │
│  user_roles (RBAC)                                          │
└─────────────────────────────────────────────────────────────┘
```

## Password Requirements (Unchanged)
- Minimum 8 characters
- At least 1 uppercase letter (A-Z)
- At least 1 lowercase letter (a-z)  
- At least 1 number (0-9)
- At least 1 special character (!@#$%^&*...)
