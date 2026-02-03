

## Plan: Create Admin User Profiles for Allam Rafat and Amr Fawzy

### Overview
Create two specific admin users with full profiles who will be the primary administrators of the 51Talk AssistHub prototype system. These users will be able to:
- Log in via regular authentication (CRM name or email)
- Access all admin features including user credential creation
- Have full system access based on the `admin` role

### Admin Users to Create

| Field | Admin 1 | Admin 2 |
|-------|---------|---------|
| **Employee Name** | Allam Rafat | Amr Fawzy |
| **CRM Name** | EGSS-allam | egsm-amr |
| **51Talk Email** | allam@51talk.com | amrwael@51talk.com |
| **Role** | admin | admin |

---

### Implementation Steps

#### Step 1: Create Edge Function for Admin Seeding
Create a new edge function `seed-admin-users` that will:
- Create auth users for both admins with secure temporary passwords
- Create profile records with CRM name, email, and position
- Assign admin role in `user_roles` table
- Return temporary credentials for first-time login

#### Step 2: Database Updates
- Insert profile records for both admins
- Insert admin role assignments
- Optionally create individual admin keys for each user

#### Step 3: Update Admin Key Login Flow
Modify `admin-key-login` to support linking admin keys to specific user accounts so that when an admin uses their key, they log in as their own identity (not a generic system admin).

#### Step 4: Cleanup
- Remove the generic `admin@51talk-quality.system` account
- Ensure only the two designated admins have admin access

---

### Technical Details

#### New Edge Function: `seed-admin-users/index.ts`
```text
Purpose: One-time seeding of admin accounts
Security: Protected by service role, no public access
Actions:
  1. Create auth.users entries via Supabase Admin API
  2. Update profiles table with CRM name and email
  3. Insert admin roles in user_roles table
  4. Generate secure temporary passwords
```

#### Modified `admin-key-login/index.ts`
```text
Changes:
  - Link admin_keys to specific user_id (add column)
  - When key matches, authenticate as that specific user
  - Fall back to first admin if no specific user linked
```

#### Database Schema Update
```text
ALTER TABLE admin_keys 
ADD COLUMN linked_user_id UUID REFERENCES auth.users(id);
```

#### Admin Key Strategy
Option A: Shared key (`admin4`) for both admins
Option B: Individual keys per admin for audit trail

---

### Security Considerations

1. **Temporary Passwords**: Admins will receive secure temporary passwords and must reset on first login
2. **Password Policy**: `must_reset_password = true` flag ensures password change
3. **Audit Trail**: All admin logins logged with timestamps
4. **RLS Compliance**: Both admins will have proper profiles that satisfy RLS policies

---

### Expected Outcome

After implementation:
- **Allam Rafat** can log in with:
  - CRM Name: `EGSS-allam`
  - Email: `allam@51talk.com`
  - Admin key: `admin4` (or individual key)

- **Amr Fawzy** can log in with:
  - CRM Name: `egsm-amr`
  - Email: `amrwael@51talk.com`
  - Admin key: `admin4` (or individual key)

Both will have full admin dashboard access, user credential creation capabilities, and system settings management.

---

### Files to Create/Modify

| File | Action |
|------|--------|
| `supabase/functions/seed-admin-users/index.ts` | Create |
| `supabase/functions/admin-key-login/index.ts` | Modify |
| Database migration for `admin_keys.linked_user_id` | Create |
| Execute seeding via edge function | Run once |

