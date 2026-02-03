
# Admin Interface Integration & Credential System Plan

## Current State Analysis

### What Already Exists
1. **Organization Hierarchy** - Fully defined in `role_hierarchy` table with 13 roles across 6 levels
2. **Admin Login Interface** - `/admin-login` page with key validation via `admin-key-login` edge function
3. **Credential Generation** - `CreateCredentialsDialog` component + `create-user-credentials` edge function
4. **Role-Based Routing** - `AppSidebar.tsx` implements `tabPermissions` for role-based navigation
5. **Miro Integration** - `MiroBoardViewer` component with workspace secret configured
6. **n8n Integration** - Webhook secrets and edge functions deployed

### Critical Issue Identified
**Admin user profiles are missing from the `profiles` table.** The admin users (Allam Rafat and Amr Fawzy) exist in `auth.users` but lack corresponding profile records, preventing proper authentication flow.

---

## Implementation Plan

### Phase 1: Fix Admin User Data Integrity

**Database Migration:**
```sql
-- Insert missing admin profiles
INSERT INTO profiles (user_id, name, email, crm_name, fiftyone_email, position, must_reset_password)
VALUES 
  ('c4dcbf84-b0c6-4a3e-a7b4-882e0b816e6c', 'Allam Rafat', 'allam@51talk.com', 'EGSS-allam', 'allam@51talk.com', 'System Administrator', true),
  ('e4d681d3-6c9b-4062-8ffc-70fe226fcc05', 'Amr Fawzy', 'amrwael@51talk.com', 'egsm-amr', 'amrwael@51talk.com', 'System Administrator', true);

-- Ensure admin roles are set
INSERT INTO user_roles (user_id, role) VALUES
  ('c4dcbf84-b0c6-4a3e-a7b4-882e0b816e6c', 'admin'),
  ('e4d681d3-6c9b-4062-8ffc-70fe226fcc05', 'admin')
ON CONFLICT (user_id) DO UPDATE SET role = 'admin';
```

### Phase 2: Generate New Admin Keys

Update the `seed-admin-users` edge function to regenerate admin keys for both users. After execution, the function returns the new keys which will be provided in the chat.

### Phase 3: Enhanced Admin Login Flow

Update `AdminLogin.tsx` to handle the `requiresManualLogin` response when service role key is unavailable:

```text
Flow Diagram:

Admin enters key → validate_admin_key RPC → Key valid?
                                              ├─ No → Show error
                                              └─ Yes → Service role available?
                                                        ├─ Yes → Auto-login with temp password
                                                        └─ No → Show email/password form for linked user
```

### Phase 4: Role-Based Interface Routing

The system already implements role-based routing. After login, users are automatically shown sidebar items based on their role:

| Role | Interface Access |
|------|------------------|
| Admin | All sections + Admin Dashboard |
| Business Line Manager | Management + All operational tabs |
| Operation Manager | Management + Team-level views |
| Team Leader | Operational + Team management |
| Quality/Trainer | Specialized + Training tools |
| Agent/Trainee | Basic operational views only |

### Phase 5: Credential Generation Flow

The existing `create-user-credentials` edge function handles:
1. Admin authentication verification
2. CRM name uniqueness check
3. Email validation (@51talk.com domain)
4. Secure password generation
5. Profile creation with role assignment
6. `must_reset_password` flag for first login

---

## Organization Hierarchy Structure

```text
Business Line Manager (Level 1)
├── Operations Department
│   └── Operation Manager (Level 2)
│       └── Team Leader (Level 3)
│           ├── Coach (Level 4)
│           │   └── Agent (Level 5)
│           └── Senior Agent (Level 4)
│               └── Agent (Level 5)
├── Workforce Management Department
│   ├── Admin (Level 0)
│   ├── Real-time Analyst (Level 3)
│   └── Reporting Team (Level 3)
└── L&D Department
    ├── L&D Management (Level 3)
    ├── Trainer (Level 4)
    │   └── Trainee (Level 5)
    └── Quality Management
        └── Quality Analyst (Level 3)
```

---

## Files to Modify

1. **Database Migration** - Create admin profiles and roles
2. **`supabase/functions/seed-admin-users/index.ts`** - Trigger to regenerate admin keys
3. **`src/pages/AdminLogin.tsx`** - Handle manual login fallback
4. **`src/components/role-overview/OrganizationHierarchy.tsx`** - Enhance visual hierarchy display

---

## Technical Details

### Admin Key Format
- Pattern: `admin-xxxxxxxx` (prefix + 8-character UUID segment)
- Storage: bcrypt-hashed in `admin_keys` table
- Validation: `validate_admin_key()` SECURITY DEFINER function

### Miro Integration Secrets
- `workspace` - Miro workspace access token
- `mirolinkpage` - Board deep link configuration
- Board ID: `uXjVGHKq4pk=`

### n8n Integration Secrets
- `n8nworkflowsouth` - Webhook URL
- `N8N_WEBHOOK_SECRET` - HMAC signature validation

---

## Deliverables

After implementation:
1. Admin profiles will be properly linked in the database
2. New admin keys will be generated and provided in the chat
3. Admin login will work end-to-end
4. Role-based routing will function correctly
5. Credential generation will create users with proper role assignment
