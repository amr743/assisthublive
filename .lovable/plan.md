
# Fix OTP Email Delivery, Login Integration, and Role-Based Routing

## Issues Identified

### Issue 1: Invalid Resend API Key (Primary OTP Failure)
The edge function logs clearly show:
```
ERROR Email send error: {
  statusCode: 401,
  name: "validation_error",
  message: "API key is invalid"
}
```
The `RESEND_API_KEY` secret is invalid or expired. This is why OTP emails are not being sent.

### Issue 2: Wrong Email Displayed in OTP Dialog
The screenshot shows `am****@51talk.com` but it should show the Gmail address (`am****@gmail.com`).

**Root cause in `src/components/ProtectedRoute.tsx` line 55:**
```typescript
// CURRENT (wrong):
userEmail={profile?.fiftyone_email || profile?.email || ''}

// SHOULD BE:
userEmail={profile?.gmail_email || ''}
```
The OTP is sent to `gmail_email`, but the UI displays `fiftyone_email` or `email`.

### Issue 3: Post-OAuth Routing for Google Sign-In
After Google OAuth completes, users need to be routed to their role-appropriate dashboard.

---

## Implementation Plan

### Step 1: Update Resend API Key (User Action Required)
The user needs to provide a valid Resend API key:
1. Go to https://resend.com/api-keys
2. Create a new API key (or verify existing one is valid)
3. Update the `RESEND_API_KEY` secret in Lovable

### Step 2: Fix Email Display in OTP Dialog
Update `ProtectedRoute.tsx` to pass the correct Gmail email:

```typescript
// src/components/ProtectedRoute.tsx line 55
<PasswordResetDialog 
  open={showPasswordReset}
  userEmail={profile?.gmail_email || ''}  // Use gmail_email for OTP display
  onPasswordChanged={() => {
    setShowPasswordReset(false);
    window.location.reload();
  }}
/>
```

### Step 3: Enhance Post-OAuth Flow in Auth.tsx
After successful Google OAuth:
1. Check if the user's email is in `approved_oauth_emails`
2. Fetch/create their profile
3. Check their role from `user_roles` table
4. Redirect to the role-appropriate dashboard

**Updated flow:**
```typescript
const handleGoogleSignIn = async () => {
  // ... existing OAuth code ...
  
  // After successful OAuth, verify approval
  const { data: { user } } = await supabase.auth.getUser();
  
  if (user?.email) {
    // Check if email is approved
    const { data: approved } = await supabase
      .from('approved_oauth_emails')
      .select('id')
      .eq('email', user.email.toLowerCase())
      .eq('is_active', true)
      .single();

    if (!approved) {
      await supabase.auth.signOut();
      toast.error('Your email is not authorized. Contact your administrator.');
      return;
    }

    // Fetch user's role for redirect
    const { data: roleData } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .single();
    
    // Redirect based on role
    const defaultRoute = roleData?.role === 'admin' ? '/admin' 
      : roleData?.role === 'realtime_analyst' || roleData?.role === 'reporting_team' 
        ? '/metrics-dashboard' : '/';
    
    navigate(defaultRoute, { replace: true });
  }
};
```

### Step 4: Update RPC Function for Login Email Lookup
The `get_login_email_by_crm` function already returns both `email` and `gmail_email`. The Auth.tsx already uses `profile.email` for authentication correctly.

---

## Files to Modify

| File | Change |
|------|--------|
| `src/components/ProtectedRoute.tsx` | Pass `gmail_email` to PasswordResetDialog |
| `src/pages/Auth.tsx` | Enhance post-OAuth routing with role-based redirect |

---

## Security Considerations

1. **OAuth Email Validation**: Only admin-approved emails can access the system via Google OAuth
2. **OTP Delivery**: OTPs are sent to the verified Gmail address stored in the database
3. **Role-Based Access**: Users are automatically redirected to their appropriate dashboard based on their assigned role

---

## Technical Flow Diagram

```
┌──────────────────────────────────────────────────────────────────┐
│                       LOGIN FLOW                                  │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│  CRM/Password Login                  Google OAuth                │
│  ┌─────────────┐                     ┌─────────────┐             │
│  │ Enter CRM   │                     │ Click Google│             │
│  │ + Password  │                     │ Sign In     │             │
│  └──────┬──────┘                     └──────┬──────┘             │
│         │                                   │                    │
│         v                                   v                    │
│  ┌─────────────┐                     ┌─────────────┐             │
│  │ RPC: lookup │                     │ Check       │             │
│  │ email by CRM│                     │ approved_   │             │
│  └──────┬──────┘                     │ oauth_emails│             │
│         │                            └──────┬──────┘             │
│         v                                   │                    │
│  ┌─────────────┐                            │                    │
│  │ Auth with   │◄───────────────────────────┘                    │
│  │ profile.email                                                 │
│  └──────┬──────┘                                                 │
│         │                                                        │
│         v                                                        │
│  ┌─────────────────────────────────────────┐                     │
│  │ Check must_reset_password               │                     │
│  └──────────────────┬──────────────────────┘                     │
│                     │                                            │
│        ┌────────────┴────────────┐                               │
│        │ true                    │ false                         │
│        v                         v                               │
│  ┌─────────────┐           ┌─────────────┐                       │
│  │ Show OTP    │           │ Route based │                       │
│  │ Dialog with │           │ on role:    │                       │
│  │ gmail_email │           │ admin→/admin│                       │
│  └─────────────┘           │ RTA→/metrics│                       │
│                            │ others→/    │                       │
│                            └─────────────┘                       │
└──────────────────────────────────────────────────────────────────┘
```

---

## Pre-Implementation Requirement

**Before proceeding**: The user must update the `RESEND_API_KEY` secret with a valid API key from https://resend.com/api-keys. Without this, OTP emails cannot be sent regardless of code fixes.
