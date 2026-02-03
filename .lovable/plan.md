
# Plan: Integrate `ghhhh` Admin Service Token

## Overview
Integrate the `ghhhh` Supabase access token into the system as an elevated admin service credential for backend operations. This will enhance admin functionality and provide a dedicated token for service-level operations.

## Implementation Steps

### Step 1: Create Admin Service Utility Module
Create a shared utility in `supabase/functions/_shared/admin-service.ts` that:
- Initializes a Supabase admin client using the `ghhhh` token
- Provides a consistent interface for service-level operations
- Includes fallback logic if the primary service key is unavailable

### Step 2: Update Edge Functions for Admin Operations
Modify the following edge functions to use the new admin service token:
- `create-user-credentials` - User account creation
- `seed-admin-users` - Admin user seeding
- `admin-key-login` - Admin authentication
- `update-user-password` - Password management

### Step 3: Rename Secret for Clarity
Recommend renaming `ghhhh` to a more descriptive name like `ADMIN_SERVICE_TOKEN` through Lovable Cloud settings for better maintainability.

### Step 4: Add Token Validation
Implement validation logic to verify the token is valid before using it in operations, with appropriate error handling.

## Technical Details

### New Shared Module Structure
```text
supabase/functions/_shared/admin-service.ts
├── getAdminClient() - Returns authenticated admin Supabase client
├── validateAdminToken() - Verifies token validity
└── withAdminPrivileges() - Wrapper for admin operations
```

### Integration Pattern
```text
Edge Function Request
        │
        ▼
┌───────────────────┐
│  JWT Auth Check   │
└───────────────────┘
        │
        ▼
┌───────────────────┐
│ Role Authorization│
└───────────────────┘
        │
        ▼
┌───────────────────┐
│  Admin Service    │ ← Uses `ghhhh` token
│  Client Init      │
└───────────────────┘
        │
        ▼
┌───────────────────┐
│ Execute Admin     │
│ Operations        │
└───────────────────┘
```

### Files to Create
1. `supabase/functions/_shared/admin-service.ts` - Admin service utilities

### Files to Modify
1. `supabase/functions/create-user-credentials/index.ts`
2. `supabase/functions/seed-admin-users/index.ts`
3. `supabase/functions/admin-key-login/index.ts`
4. `supabase/functions/update-user-password/index.ts`

## Security Considerations
- The token will be accessed via `Deno.env.get('ghhhh')`
- All operations requiring this token will still require JWT authentication first
- Audit logging will track which operations use the admin service token

## Estimated Changes
- 1 new file created
- 4 edge functions updated
- No database changes required
