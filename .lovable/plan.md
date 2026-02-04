
# Authentication System Redesign Plan

## Overview
This plan redesigns the entire authentication and credential management system to use Gmail addresses instead of @51talk.com emails for all email communications. The system will send welcome emails with credentials, OTP verification codes, and password reset codes to the user's Gmail address stored in their profile.

## Current State Analysis
- **Email Field Used**: Currently uses `fiftyone_email` (@51talk.com) for OTP delivery
- **Missing Feature**: No welcome email sent with temporary credentials
- **Credential Creation**: Admin manually shares credentials (no email automation)
- **Password Rules**: Already enforced (8+ chars, uppercase, lowercase, number) but missing special character requirement

---

## Technical Changes

### Phase 1: Database Schema Update
**Migration Required**: Rename field to clarify purpose

```sql
-- Add gmail_email column (primary email for all communications)
ALTER TABLE profiles ADD COLUMN gmail_email TEXT;

-- Migrate existing recovery_email data that ends with @gmail.com
UPDATE profiles 
SET gmail_email = recovery_email 
WHERE recovery_email ILIKE '%@gmail.com';

-- Update the profiles table comment for clarity
COMMENT ON COLUMN profiles.gmail_email IS 'Primary Gmail address for OTP, password reset, and welcome emails';
```

### Phase 2: Edge Function Updates

#### 2.1 `create-user-credentials/index.ts`
**Changes:**
- Rename `fiftyOneEmail` parameter to `gmail` (required field)
- Make Gmail a required field with @gmail.com validation
- Store Gmail in new `gmail_email` column
- Create user with Gmail as primary email in Supabase Auth
- Send welcome email with credentials automatically after user creation

**New Welcome Email Content:**
- Username (CRM Name)
- Temporary Password
- Login URL
- First login instructions

#### 2.2 `send-password-otp/index.ts`
**Changes:**
- Change from `fiftyone_email` to `gmail_email` for OTP delivery
- Update validation to require @gmail.com instead of @51talk.com
- Update email template subject/branding

#### 2.3 `verify-password-otp/index.ts`
**Minor Updates:**
- No logic changes needed (uses stored `email_sent_to` from OTP record)

#### 2.4 `update-user-password/index.ts`
**Changes:**
- Add special character requirement validation: `/[!@#$%^&*(),.?":{}|<>]/`
- Update minimum length to 8 (already done)

### Phase 3: Frontend Component Updates

#### 3.1 `CreateCredentialsDialog.tsx`
**Changes:**
- Replace "51Talk Email" field with "Gmail Address" (required)
- Remove "Recovery Email" field (Gmail becomes primary)
- Update validation to require @gmail.com
- Show success message indicating email was sent to user's Gmail
- Remove manual credential display (credentials sent via email)

#### 3.2 `Auth.tsx` (Login Page)
**Changes:**
- Update RPC call to use `gmail_email` for email lookup
- Update placeholder text and labels

#### 3.3 `PasswordResetDialog.tsx`
**Changes:**
- Update dialog description to reference Gmail instead of @51talk.com
- Update email masking display

#### 3.4 `OTPVerificationStep.tsx`
**Changes:**
- Update messaging to reference Gmail instead of 51talk email
- Update masked email fallback from `****@51talk.com` to `****@gmail.com`

### Phase 4: Database Function Update

#### 4.1 `get_login_email_by_crm` Function
**Changes:**
- Return `gmail_email` instead of `fiftyone_email`

```sql
CREATE OR REPLACE FUNCTION public.get_login_email_by_crm(crm_name_input text)
RETURNS TABLE(email text, gmail_email text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  RETURN QUERY
  SELECT p.email, p.gmail_email
  FROM public.profiles p
  WHERE p.crm_name = crm_name_input
  LIMIT 1;
END;
$$;
```

### Phase 5: New Edge Function

#### 5.1 `send-welcome-credentials/index.ts`
**New Function**: Sends welcome email with credentials

**Functionality:**
- Accept: user_id, crmName, temporaryPassword, gmail
- Send formatted HTML email with:
  - Welcome message
  - CRM Name (username)
  - Temporary password
  - Login URL
  - First login instructions
  - Password requirements for new password

---

## Complete User Journey Flow

### A. Credential Creation (Admin)
```text
1. Admin navigates to Role Overview → Create Credentials
2. Admin fills form:
   - Employee Name (required)
   - CRM Name/Username (required)
   - Gmail Address (required, must be @gmail.com)
   - Phone Number (optional)
   - Position (optional)
   - Access Level/Role (required)
3. Admin clicks "Generate Credentials"
4. System creates user with Gmail as login email
5. System sends welcome email to Gmail with:
   - Username (CRM Name)
   - Temporary Password
   - Login instructions
6. Admin sees success message: "Credentials created and sent to [masked Gmail]"
```

### B. First Login (User)
```text
1. User receives welcome email in Gmail inbox
2. User goes to /auth login page
3. User enters CRM Name and temporary password
4. System authenticates user
5. System detects must_reset_password = true
6. System shows OTP verification dialog
7. User clicks "Send Verification Code"
8. System sends 6-digit OTP to user's Gmail
9. User enters OTP from Gmail
10. System verifies OTP
11. System shows "Create New Password" form
12. User creates password meeting requirements:
    - 8+ characters
    - 1 uppercase letter
    - 1 lowercase letter
    - 1 number
    - 1 special character (!@#$%^&*...)
13. System saves new password
14. User redirected to appropriate dashboard
```

### C. Password Change (Settings)
```text
1. User navigates to Settings → Change Password
2. User initiates password change
3. System sends OTP to user's Gmail
4. User enters OTP from Gmail
5. System verifies OTP
6. User creates new password (same requirements)
7. Password updated successfully
```

---

## Files to Modify

| File | Change Type | Description |
|------|-------------|-------------|
| `supabase/migrations/new_migration.sql` | Create | Add gmail_email column, update RPC function |
| `supabase/functions/create-user-credentials/index.ts` | Modify | Change to Gmail, add welcome email |
| `supabase/functions/send-password-otp/index.ts` | Modify | Use gmail_email instead of fiftyone_email |
| `supabase/functions/update-user-password/index.ts` | Modify | Add special character validation |
| `src/components/role-overview/CreateCredentialsDialog.tsx` | Modify | Gmail field, hide credentials after creation |
| `src/components/auth/PasswordResetDialog.tsx` | Modify | Update messaging |
| `src/components/auth/OTPVerificationStep.tsx` | Modify | Update Gmail references |
| `src/pages/Auth.tsx` | Modify | Update login flow for gmail_email |
| `src/contexts/AuthContext.tsx` | Modify | Update Profile interface |

---

## Security Considerations

1. **Email Validation**: Strict @gmail.com domain validation on both frontend and backend
2. **OTP Security**: Maintained - bcrypt hashing, 15-min expiry, 3 attempts max, exponential backoff
3. **Password Requirements**: Enhanced with special character requirement
4. **Rate Limiting**: Existing rate limiting preserved (3 OTP requests per hour)
5. **RLS Policies**: No changes needed - existing policies remain effective

## Password Rules Summary
- Minimum 8 characters
- At least 1 uppercase letter (A-Z)
- At least 1 lowercase letter (a-z)
- At least 1 number (0-9)
- At least 1 special character (!@#$%^&*(),.?":{}|<>)
