
# OTP-Secured Password Reset & Admin Keys Security Plan

## Overview

This plan implements a secure One-Time PIN (OTP) verification flow for first-time password resets via @51talk.com email, along with fixing the admin_keys table security and providing guidance for testing profile access.

---

## Part 1: Testing Profile Access by Role

### Manual Testing Approach
To verify the hierarchy-based RLS policies work correctly, test with these scenarios:

| Login As | Should See | Should NOT See |
|----------|------------|----------------|
| Agent | Own profile only | Other agents, managers |
| Team Leader | Own team members | Other teams |
| Operation Manager | Their business unit | Other units |
| Admin | All profiles | N/A |

### Test Credentials
Use the admin interface to create test users for each role, then verify access patterns.

---

## Part 2: Fix admin_keys Table Security

### Current Issue
The RLS policies on `admin_keys` are defined as PERMISSIVE but should be RESTRICTIVE to prevent any bypass.

### Database Migration
```sql
-- Drop existing permissive policies
DROP POLICY IF EXISTS "No direct access to admin_keys" ON public.admin_keys;
DROP POLICY IF EXISTS "No direct insert to admin_keys" ON public.admin_keys;
DROP POLICY IF EXISTS "No direct update to admin_keys" ON public.admin_keys;
DROP POLICY IF EXISTS "No direct delete from admin_keys" ON public.admin_keys;

-- Create RESTRICTIVE policies that block ALL access
CREATE POLICY "Block all direct SELECT on admin_keys"
  ON public.admin_keys AS RESTRICTIVE
  FOR SELECT TO public USING (false);

CREATE POLICY "Block all direct INSERT on admin_keys"
  ON public.admin_keys AS RESTRICTIVE
  FOR INSERT TO authenticated WITH CHECK (false);

CREATE POLICY "Block all direct UPDATE on admin_keys"
  ON public.admin_keys AS RESTRICTIVE
  FOR UPDATE TO authenticated USING (false);

CREATE POLICY "Block all direct DELETE on admin_keys"
  ON public.admin_keys AS RESTRICTIVE
  FOR DELETE TO authenticated USING (false);
```

---

## Part 3: OTP Email Verification System

### Architecture Flow

```text
User logs in with temporary password
         │
         ▼
ProtectedRoute detects must_reset_password = true
         │
         ▼
OTP Request Dialog appears → User clicks "Send OTP"
         │
         ▼
send-password-otp edge function:
  1. Validates user session
  2. Generates 6-digit OTP
  3. Stores hashed OTP in password_reset_otp table
  4. Sends email via Resend to user's @51talk.com address
         │
         ▼
User enters OTP code received in email
         │
         ▼
verify-password-otp edge function:
  1. Validates OTP against stored hash
  2. Checks expiry (15 minutes)
  3. Returns verification token
         │
         ▼
User can now set new password (existing flow)
```

### Database Schema

**New Table: `password_reset_otp`**

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Foreign key to auth.users |
| otp_hash | text | bcrypt hash of 6-digit OTP |
| email_sent_to | text | @51talk.com email address |
| expires_at | timestamptz | Expiry time (15 min from creation) |
| verified | boolean | Whether OTP was successfully verified |
| attempts | integer | Failed verification attempts (max 3) |
| created_at | timestamptz | Creation timestamp |

### Edge Functions

**1. `send-password-otp/index.ts`**

Responsibilities:
- Authenticate user session
- Generate cryptographically secure 6-digit OTP
- Store bcrypt-hashed OTP in database
- Send email via Resend to user's `fiftyone_email`
- Rate limit: Max 3 OTP requests per hour

**2. `verify-password-otp/index.ts`**

Responsibilities:
- Validate user session
- Compare submitted OTP against stored hash
- Enforce 3-attempt maximum
- Check 15-minute expiry window
- Mark OTP as verified on success
- Return success token for password update

### Frontend Components

**Updated `PasswordResetDialog.tsx`**

New two-step flow:
1. **Step 1 - OTP Request**: Shows user's @51talk.com email, "Send Verification Code" button
2. **Step 2 - OTP Verification**: 6-digit input field, resend option, countdown timer
3. **Step 3 - Password Entry**: Existing password form (only after OTP verified)

### Email Template

Subject: "Your 51Talk AssistHub Verification Code"

```html
<h2>Password Reset Verification</h2>
<p>Your one-time verification code is:</p>
<h1 style="font-size: 32px; letter-spacing: 8px;">{{OTP_CODE}}</h1>
<p>This code expires in 15 minutes.</p>
<p>If you did not request this, please contact your administrator immediately.</p>
```

---

## Part 4: Role-to-Interface Mapping

The credential creation system automatically maps positions to interfaces:

| Role | Primary Interface | Tab Access |
|------|-------------------|------------|
| agent | Dashboard, Start Call, Planner | Basic operations |
| senior_agent | Dashboard, Monitor, Planner | + Small team metrics |
| coach | Dashboard, Coaching Hub | + Coaching tools |
| team_leader | Dashboard, All operational tabs | + Team management |
| trainer | Training tools, Knowledge Base | L&D specific |
| quality | Monitor, Audit History | Quality management |
| realtime_analyst | Metrics Dashboard, Conformance | WFM access |
| reporting_team | Metrics Dashboard, Planner | Reporting only |
| admin | Admin Dashboard, Role Overview | Full system access |

---

## Files to Create/Modify

### New Files
1. `supabase/functions/send-password-otp/index.ts` - OTP generation and email
2. `supabase/functions/verify-password-otp/index.ts` - OTP verification
3. `src/components/auth/OTPVerificationStep.tsx` - OTP input UI component

### Modified Files
1. `src/components/auth/PasswordResetDialog.tsx` - Add OTP verification flow
2. `src/components/ProtectedRoute.tsx` - Integrate OTP step

### Database Migration
1. Create `password_reset_otp` table with RLS
2. Fix `admin_keys` RLS policies

---

## Security Considerations

1. **OTP Security**
   - 6-digit numeric code (1,000,000 combinations)
   - bcrypt hashed storage (no plaintext)
   - 15-minute expiry window
   - Maximum 3 verification attempts
   - Rate limited to 3 requests per hour

2. **Email Security**
   - OTP only sent to verified @51talk.com addresses
   - Email stored in profile, not user-provided

3. **Admin Keys**
   - RESTRICTIVE RLS prevents all direct table access
   - Validation only via SECURITY DEFINER function

---

## Technical Specifications

### OTP Generation
```typescript
function generateOTP(): string {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return String(array[0] % 1000000).padStart(6, '0');
}
```

### Resend Integration
Using existing `RESEND_API_KEY` secret for email delivery.

### Error Handling
- Invalid OTP: "Incorrect verification code"
- Expired OTP: "Code has expired. Request a new one."
- Too many attempts: "Too many failed attempts. Request a new code."
- Rate limited: "Please wait before requesting another code."

---

## Deliverables

1. Fixed admin_keys RLS with RESTRICTIVE policies
2. New password_reset_otp table with proper security
3. Two new edge functions for OTP flow
4. Updated password reset UI with email verification step
5. Test guidance for profile access verification
