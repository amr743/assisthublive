
# Login Page Interface Setup

## Overview
This plan will wire up the existing Auth page and enable authentication protection across the application. The Auth.tsx page already exists with full login/signup functionality but isn't connected to the routing system.

## Current State
- **Auth.tsx**: Complete login/signup page exists but isn't in the routes
- **ProtectedRoute**: Currently disabled (allows all access without authentication)
- **AdminLogin**: References `/auth` route which doesn't exist yet
- **AuthContext**: Fully implemented with signIn, signUp, signOut functions

## Implementation Steps

### Step 1: Add Auth Route to App.tsx
Add the `/auth` route to the application router so the login page is accessible.

### Step 2: Enable Route Protection
Update `ProtectedRoute` component to:
- Check if user is authenticated
- Redirect unauthenticated users to `/auth`
- Show loading state while checking authentication

### Step 3: Add Auto-Redirect for Authenticated Users
Update `Auth.tsx` to automatically redirect logged-in users to the dashboard, preventing them from seeing the login page when already authenticated.

### Step 4: Input Validation Enhancement
Add zod schema validation for email/password inputs to improve security and provide better error messages.

## Files to Modify
1. `src/App.tsx` - Add Auth route
2. `src/components/ProtectedRoute.tsx` - Enable authentication checks
3. `src/pages/Auth.tsx` - Add auto-redirect for authenticated users and zod validation

## Technical Details

### Route Configuration
```text
/auth       -> Auth.tsx (public)
/admin-login -> AdminLogin.tsx (public)
/*          -> Protected routes (require authentication)
```

### Authentication Flow
```text
User visits protected route
       |
       v
  Is authenticated?
       |
   No / \ Yes
     /   \
    v     v
Redirect   Show
to /auth   content
```

### Validation Schema
Will use zod for:
- Email format validation
- Password minimum length (6 characters)
- Name field requirements
