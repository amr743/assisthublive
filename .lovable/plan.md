
# Admin Data Configuration & Phone Integration Plan

## Overview

This plan updates the admin user records with the correct information provided and adds phone number support to the system.

---

## Current Issues Identified

| Field | Allam Rafat | Amr Wael (Currently "Amr Fawzy") |
|-------|-------------|-----------------------------------|
| **Name** | ✅ Correct | ❌ Wrong - shows "Amr Fawzy" |
| **CRM Name** | ✅ EGSS-allam | ❌ Wrong - shows "egsm-amr", should be "EG-ADM" |
| **Email** | ✅ allam@51talk.com | ✅ amrwael@51talk.com |
| **Phone** | ❌ Missing | ❌ Missing |

---

## Implementation Steps

### Phase 1: Database Schema Update

**Add phone_number column to profiles table:**

```sql
ALTER TABLE public.profiles 
ADD COLUMN phone_number text;

-- Add comment for documentation
COMMENT ON COLUMN public.profiles.phone_number IS 'Employee phone number with country code';
```

### Phase 2: Fix Admin User Data

**Update Amr's profile with correct information:**

```sql
-- Fix Amr Wael's profile (currently incorrectly named "Amr Fawzy")
UPDATE public.profiles 
SET 
  name = 'Amr Wael',
  crm_name = 'EG-ADM',
  phone_number = '+201211814972'
WHERE user_id = 'e4d681d3-6c9b-4062-8ffc-70fe226fcc05';

-- Add Allam's phone number
UPDATE public.profiles 
SET phone_number = '+201210877426'
WHERE user_id = 'c4dcbf84-b0c6-4a3e-a7b4-882e0b816e6c';
```

**Update auth.users metadata for Amr:**

This requires calling the admin API to update user_metadata with the corrected name and CRM.

### Phase 3: Update Edge Function

**Modify `seed-admin-users/index.ts`:**

Update the ADMIN_USERS constant with correct data:

```typescript
const ADMIN_USERS = [
  {
    employeeName: 'Allam Rafat',
    crmName: 'EGSS-allam',
    email: 'allam@51talk.com',
    phone: '+201210877426',
    position: 'System Administrator'
  },
  {
    employeeName: 'Amr Wael',  // Fixed from "Amr Fawzy"
    crmName: 'EG-ADM',         // Fixed from "egsm-amr"
    email: 'amrwael@51talk.com',
    phone: '+201211814972',
    position: 'System Administrator'
  }
];
```

### Phase 4: Update Credential Creation Dialog

**Modify `CreateCredentialsDialog.tsx`:**

Add phone number field to the form:

```typescript
// Add to form state
const [phoneNumber, setPhoneNumber] = useState('');

// Add to form UI
<div className="space-y-2">
  <Label htmlFor="phoneNumber">Phone Number</Label>
  <Input
    id="phoneNumber"
    type="tel"
    placeholder="+20..."
    value={phoneNumber}
    onChange={(e) => setPhoneNumber(e.target.value)}
  />
</div>

// Include in API call
body: {
  ...existing fields,
  phoneNumber,
}
```

### Phase 5: Update create-user-credentials Edge Function

**Modify `create-user-credentials/index.ts`:**

Accept and store phone number:

```typescript
const { employeeName, crmName, position, role, fiftyOneEmail, recoveryEmail, phoneNumber } = await req.json();

// Update profile with phone
await supabaseAdmin
  .from('profiles')
  .update({
    crm_name: crmName,
    position: position || null,
    fiftyone_email: fiftyOneEmail,
    recovery_email: recoveryEmail || null,
    phone_number: phoneNumber || null,
    must_reset_password: true
  })
  .eq('user_id', userId);
```

### Phase 6: Create Edge Function to Update Auth Metadata

**New function to fix Amr's auth.users record:**

The edge function will call `supabaseAdmin.auth.admin.updateUserById()` to fix the user_metadata for Amr's account.

---

## Files to Modify

| File | Change |
|------|--------|
| **Database Migration** | Add `phone_number` column, update admin profiles |
| `supabase/functions/seed-admin-users/index.ts` | Fix ADMIN_USERS data, add phone field |
| `supabase/functions/create-user-credentials/index.ts` | Accept phoneNumber parameter |
| `src/components/role-overview/CreateCredentialsDialog.tsx` | Add phone number input field |

---

## Corrected Admin Information

After implementation, the admin data will be:

| Admin | Name | CRM Name | Phone | Email |
|-------|------|----------|-------|-------|
| **1** | Allam Rafat | EGSS-allam | +201210877426 | allam@51talk.com |
| **2** | Amr Wael | EG-ADM | +201211814972 | amrwael@51talk.com |

---

## Admin Keys

The existing admin keys remain valid:
- **Allam Rafat**: `admin-ce42ce6e` (key linked to user_id c4dcbf84...)
- **Amr Wael**: `admin-508ffdc5` (key linked to user_id e4d681d3...)

If new keys are needed, the `seed-admin-users` function can regenerate them.

---

## Security Considerations

1. Phone numbers stored in `profiles` table inherit existing RLS policies
2. Only users in the hierarchy can view phone numbers of their team members
3. Admin-only access for credential creation remains enforced

---

## Role-to-Interface Integration Flow

```text
Admin Login (/admin-login)
        │
        ▼
Admin Key Validation (validate_admin_key RPC)
        │
        ▼
Authentication (email/password)
        │
        ▼
AuthContext loads profile + role
        │
        ▼
AppSidebar renders based on role
        │
        ▼
Admin sees: Dashboard, Admin Dashboard, Role Overview, All Tabs
```

The system correctly routes admins to the full interface with access to:
- Role Overview (credential creation)
- Organization Hierarchy visualization
- All operational tabs
- System settings and data management
