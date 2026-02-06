

# Fix Welcome Email Delivery -- Verified Domain Setup

## Root Cause

The edge function logs show the exact error:

```
Error sending welcome email: {
  statusCode: 403,
  name: "validation_error",
  message: "You can only send testing emails to your own email address.
  To send emails to other recipients, please verify a domain at
  resend.com/domains, and change the 'from' address to an email
  using this domain."
}
```

All three email-sending edge functions use invalid sender addresses:

| Function | Current `from` Address | Status |
|----------|----------------------|--------|
| `create-user-credentials` | `AssistHub <onboarding@resend.dev>` | Blocked (test domain) |
| `send-coaching-notification` | `51Talk QA <noreply@resend.dev>` | Blocked (test domain) |
| `request-password-reset` | `51Talk AssistHub <noreply@assisthubvo.lovable.app>` | May work if domain verified |

Resend's test domain (`resend.dev`) only allows sending emails to the account owner's own email address. To send to any recipient, a verified domain must be used.

## Prerequisites (User Action Required)

Before implementation can proceed, the domain `assisthub.live` needs to be verified with Resend:

1. Go to [resend.com/domains](https://resend.com/domains)
2. Add the domain `assisthub.live`
3. Add the DNS records (MX, SPF, DKIM) that Resend provides to the domain's DNS settings
4. Wait for verification to complete (usually a few minutes)

Once verified, all emails will be sent from `noreply@assisthub.live` -- matching the unified domain strategy.

## Implementation Changes

### 1. Update `create-user-credentials` Edge Function

Update both email sends (welcome + password reset) to use the verified domain sender:

**Welcome Email (new user creation):**
- Change `from` to: `51Talk AssistHub <noreply@assisthub.live>`
- Enhance the HTML template with 51Talk branding (gold/blue gradient header)
- Include all credentials: System Email, CRM Name, Temporary Password
- Add clear call-to-action button linking to the login page
- Add security warning about mandatory password change

**Password Reset Email (existing user):**
- Same `from` address update
- Same branded template style

### 2. Update `send-coaching-notification` Edge Function

- Change `from` to: `51Talk AssistHub <noreply@assisthub.live>`

### 3. Update `request-password-reset` Edge Function

- Change `from` to: `51Talk AssistHub <noreply@assisthub.live>`
- This ensures all emails come from the same verified domain

### 4. Enhanced Welcome Email Template

The welcome email will be a professionally branded HTML email:

```text
+--------------------------------------------------+
|  51Talk AssistHub (gold/blue gradient header)     |
|  "Welcome to AssistHub!"                         |
+--------------------------------------------------+
|                                                  |
|  Hello {Employee Name},                          |
|                                                  |
|  Your account has been created. Below are your   |
|  login credentials:                              |
|                                                  |
|  +--------------------------------------------+  |
|  | System Email:  user@assisthub.live         |  |
|  | CRM Name:      EGLP-Username               |  |
|  | Temp Password: ****************             |  |
|  +--------------------------------------------+  |
|                                                  |
|  [  Login to AssistHub  ] (orange button)        |
|                                                  |
|  Warning: You MUST change your password on       |
|  first login.                                    |
|                                                  |
|  --- Footer ---                                  |
|  51Talk AssistHub | Automated notification       |
+--------------------------------------------------+
```

### 5. Password Reset Email Template

Similar branded template for when an existing user gets their password reset:

```text
+--------------------------------------------------+
|  51Talk AssistHub (gold/blue gradient header)     |
|  "Password Reset"                                |
+--------------------------------------------------+
|                                                  |
|  Hello {Employee Name},                          |
|                                                  |
|  Your password has been reset by an admin.       |
|  New credentials:                                |
|                                                  |
|  +--------------------------------------------+  |
|  | System Email:  user@assisthub.live         |  |
|  | CRM Name:      EGLP-Username               |  |
|  | New Password:  ****************             |  |
|  +--------------------------------------------+  |
|                                                  |
|  [  Login to AssistHub  ] (orange button)        |
|                                                  |
+--------------------------------------------------+
```

## Files to Modify

| File | Change |
|------|--------|
| `supabase/functions/create-user-credentials/index.ts` | Update both `from` addresses from `onboarding@resend.dev` to `noreply@assisthub.live`; enhance HTML templates with branded design |
| `supabase/functions/send-coaching-notification/index.ts` | Update `from` address from `noreply@resend.dev` to `noreply@assisthub.live` |
| `supabase/functions/request-password-reset/index.ts` | Update `from` address from `noreply@assisthubvo.lovable.app` to `noreply@assisthub.live` |

## Technical Details

- All 3 edge functions already have `RESEND_API_KEY` available and working
- The Resend SDK initialization is already correct in all functions
- The email HTML templates are inline (no external template files needed)
- No frontend changes are required -- the credential creation UI already shows email status
- The `emailSent` flag in the response already tells the UI whether the email was delivered
- Edge functions will be redeployed automatically after code changes

## Summary

This is primarily a configuration fix (wrong sender domain) combined with template enhancements. The email infrastructure code already exists and works -- the only blocker is the unverified sender domain. Once `assisthub.live` is verified in Resend, all three email flows (welcome, password reset, coaching notification) will deliver successfully.

