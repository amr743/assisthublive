
# Comprehensive System Analysis and Fix Plan

## Executive Summary
The persistent "Edge Function returned a non-2xx status code" error stems from an **invalid RESEND_API_KEY** in the `send-password-otp` edge function. The logs conclusively show a 401 "API key is invalid" error from Resend's API. This cascades to block password reset OTPs and welcome emails for new users.

---

## Part 1: Root Cause Analysis

### Primary Issue: RESEND_API_KEY Invalid
```text
Error Log Evidence:
┌─────────────────────────────────────────────────────────┐
│ Email send error: {                                     │
│   statusCode: 401,                                      │
│   name: "validation_error",                             │
│   message: "API key is invalid"                         │
│ }                                                       │
└─────────────────────────────────────────────────────────┘
```

**Impact Chain:**
1. `send-password-otp` fails - Users cannot receive OTP codes
2. Password reset flow blocked - Users with `must_reset_password=true` cannot access system
3. `create-user-credentials` welcome emails fail - New users don't receive credentials
4. User `EG-ADM` (admin) currently blocked from accessing the system

---

## Part 2: Fixes Required

### Fix 1: Obtain Valid RESEND_API_KEY
**Action Required from User:**
1. Go to [resend.com/api-keys](https://resend.com/api-keys)
2. Revoke any existing invalid keys
3. Generate a **new** API key
4. Verify the Resend account has a verified domain (check [resend.com/domains](https://resend.com/domains))
5. Provide the new key for updating

### Fix 2: Add Email Service Fallback UI
Enhance the `OTPVerificationStep` component to show a more helpful error message when email service fails, instead of a generic error.

**Changes:**
- Add specific error detection for email service failures
- Show user-friendly message: "Email service temporarily unavailable. Please contact your administrator."
- Log detailed error for debugging

### Fix 3: Add Manual OTP Bypass for Admins (Optional Safety Net)
Create an admin override mechanism to generate OTPs manually when email service is down - displayed in console for admin to communicate to user.

---

## Part 3: System Functionality Verification Matrix

### Edge Functions Status (26 total)

| Function | Status | Dependencies |
|----------|--------|--------------|
| `send-password-otp` | BROKEN | RESEND_API_KEY |
| `verify-password-otp` | Works | Depends on send-password-otp |
| `update-user-password` | Works | Service role key |
| `create-user-credentials` | Partial | RESEND_API_KEY (for emails) |
| `analyze-call-quality` | Works | LOVABLE_API_KEY |
| `analyze-customer-sentiment` | Works | LOVABLE_API_KEY |
| `generate-call-remark` | Works | LOVABLE_API_KEY |
| `generate-coaching-points` | Works | LOVABLE_API_KEY |
| `generate-game-plan` | Works | LOVABLE_API_KEY |
| `fiftyone-talk-assist` | Works | LOVABLE_API_KEY |
| `transcribe-call` | Works | LOVABLE_API_KEY |
| `audit-remark-screenshot` | Works | LOVABLE_API_KEY |
| `elevenlabs-tts` | Works | ELEVENLABS_API_KEY (connector) |
| `firecrawl-search` | Works | FIRECRAWL_API_KEY (connector) |
| `web-rater-search` | Works | LOVABLE_API_KEY |
| `n8n-ticket-routing` | Works | N8N_WEBHOOK_SECRET |
| `n8n-data-sync` | Works | N8N_WEBHOOK_SECRET |
| `n8n-report-generation` | Works | N8N_WEBHOOK_SECRET |
| `generate-excel-report` | Works | No external deps |
| `generate-powerpoint-review` | Works | LOVABLE_API_KEY |
| `seed-admin-users` | Works | Service role key |
| `seed-test-data` | Works | Service role key |
| `send-coaching-notification` | Check | RESEND_API_KEY |
| `miro-workspace-config` | Works | Miro config secrets |
| `generate-admin-password` | Works | No external deps |

### Role-Based Access Control (13 Roles)

| Role | Default Route | Tab Access |
|------|---------------|------------|
| admin | /admin | All tabs |
| business_line_manager | / | All except Admin Dashboard |
| operation_manager | / | All except Admin Dashboard |
| team_leader | / | All except Admin Dashboard, SharePoint |
| quality | / | Most tabs, SharePoint access |
| realtime_analyst | /metrics-dashboard | Metrics, Planner, Web Rater, Settings |
| reporting_team | /metrics-dashboard | Metrics, Planner, Settings |
| lnd_management | / | Most tabs |
| trainer | / | Most tabs, SharePoint |
| coach | / | Standard agent+ access |
| senior_agent | / | Standard agent+ access |
| agent | / | Basic access (no Monitor, Audit History) |
| trainee | / | Basic access |

### Database Security
- RLS policies: **No issues found** (linter passed)
- All sensitive tables properly protected
- Role hierarchy enforced via `has_role_or_higher()` function

---

## Part 4: Implementation Steps

### Step 1: Fix RESEND_API_KEY (Critical)
1. User provides new valid API key from Resend
2. Update the secret in Lovable Cloud
3. Force redeploy `send-password-otp` function
4. Test OTP delivery

### Step 2: Enhance Error Handling
Update `OTPVerificationStep.tsx`:
- Add email service failure detection
- Improve error messages for users
- Add retry mechanism with exponential backoff

### Step 3: Update PasswordResetDialog
- Better handling of edge function errors
- Clear user messaging when email service unavailable

### Step 4: Test All Authentication Flows
1. Login with CRM name
2. Login with Gmail email
3. Google OAuth login (for approved emails)
4. Password reset with OTP
5. New user credential creation

### Step 5: Test Role-Based Access
For each role, verify:
- Correct tabs are visible in sidebar
- Correct default route on login
- Data access restricted appropriately
- Actions permitted match role level

### Step 6: Test Core Features

**Start Live Call:**
- Customer search
- New customer creation
- Audio recording
- Live transcription (transcribe-call)
- AI remark generation (generate-call-remark)
- Follow-up scheduling

**Monitor Tab:**
- Call upload
- AI quality analysis (analyze-call-quality)
- Remark screenshot audit (audit-remark-screenshot)
- Quality scorecard
- Coaching ticket creation

**Tickets:**
- Ticket creation by role
- Ticket assignment
- Status updates
- n8n routing (if triggered)

**Metrics Dashboard:**
- Agent view (own metrics)
- Team view (for TL+)
- Leadership dashboard
- Export functionality

**Other Tabs:**
- Web Rater search
- 51Talk Assist AI chat
- Knowledge Base articles
- Coaching Hub
- Customer Feedback

---

## Part 5: Security Considerations

### Current Security Status: GOOD
- No RLS policy violations detected
- Proper role hierarchy enforcement
- Password complexity requirements enforced
- OTP-based identity verification
- Service role keys properly isolated

### Recommendations
1. Monitor RESEND_API_KEY health with periodic test emails
2. Add circuit breaker pattern for external API calls
3. Consider backup email provider for critical communications

---

## Technical Details

### Files to Modify

1. **`src/components/auth/OTPVerificationStep.tsx`**
   - Add email service failure detection
   - Improve error messaging

2. **`src/components/auth/PasswordResetDialog.tsx`**
   - Better error handling for edge function failures

3. **Edge function redeployment**
   - `send-password-otp` (after API key update)

### Dependencies to Verify
- RESEND_API_KEY - Must be valid
- LOVABLE_API_KEY - Confirmed working
- ELEVENLABS_API_KEY - Connector-managed
- FIRECRAWL_API_KEY - Connector-managed
- N8N_WEBHOOK_SECRET - Configured

---

## Action Items Summary

1. **IMMEDIATE**: Get new RESEND_API_KEY from user
2. **HIGH**: Update secret and redeploy send-password-otp
3. **MEDIUM**: Add better error handling in UI
4. **LOW**: Add admin bypass mechanism for OTP
5. **TESTING**: Comprehensive role and feature testing after fixes

