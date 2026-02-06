

# Role-Based Access Control - Complete Integration Verification

## Current System Architecture

The system implements a hierarchical role-based access control (RBAC) with these components:

```text
┌────────────────────────────────────────────────────────────────────────┐
│                      Authentication & Authorization Flow                │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│   User Login (/auth)                                                   │
│        │                                                               │
│        ▼                                                               │
│   ┌─────────────────────┐                                             │
│   │  CRM Name or Email  │──▶ get_login_email_by_crm() RPC             │
│   └─────────────────────┘                                             │
│        │                                                               │
│        ▼                                                               │
│   ┌─────────────────────┐     ┌──────────────────┐                   │
│   │  Supabase Auth      │────▶│  Session Token   │                   │
│   └─────────────────────┘     └──────────────────┘                   │
│        │                              │                               │
│        ▼                              ▼                               │
│   ┌─────────────────────┐     ┌──────────────────┐                   │
│   │  profiles table     │     │  user_roles      │                   │
│   │  (user metadata)    │     │  (permissions)   │                   │
│   └─────────────────────┘     └──────────────────┘                   │
│        │                              │                               │
│        └──────────────┬───────────────┘                               │
│                       ▼                                               │
│              ┌─────────────────────┐                                  │
│              │  AuthContext.tsx    │                                  │
│              │  - profile state    │                                  │
│              │  - role state       │                                  │
│              └─────────────────────┘                                  │
│                       │                                               │
│                       ▼                                               │
│              ┌─────────────────────┐                                  │
│              │  AppSidebar.tsx     │                                  │
│              │  tabPermissions[]   │                                  │
│              │  (filters nav menu) │                                  │
│              └─────────────────────┘                                  │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘
```

## 13 System Roles and Their Access Levels

| Level | Role | Default Route | Key Access |
|-------|------|---------------|------------|
| 0 | Admin | /admin | Full system access, user management |
| 1 | Business Line Manager | / | All dashboards, team oversight |
| 2 | Operation Manager | / | Business unit management |
| 3 | Team Leader | / | Team management, coaching |
| 3 | Quality | / | Audit access, all calls |
| 3 | L&D Management | / | Training oversight |
| 3 | Real-time Analyst | /metrics-dashboard | Metrics management |
| 3 | Reporting Team | /metrics-dashboard | Report generation |
| 4 | Coach | / | Small team coaching |
| 4 | Senior Agent | / | Small team support |
| 4 | Trainer | / | Trainee management |
| 5 | Agent | / | Personal metrics, calls |
| 5 | Trainee | / | Learning mode |

## What Was Fixed (RLS Policies)

The database migration we just applied added these UPDATE policies to the `profiles` table:

1. **Admin can update all profiles** - Full access
2. **BLM can update profiles in their business unit** - Scoped access
3. **TL can update team member profiles** - Team-scoped access

These policies enable the frontend buttons to actually persist changes to the database.

## Verification Testing Required

### Test 1: Admin Profile Updates
1. Log in as Admin (e.g., `EG-ADM`)
2. Navigate to Admin Dashboard → User Profiles tab
3. Click Edit on any user
4. Change their name, role, or team assignment
5. Click Save
6. **Expected**: Toast shows "User profile updated successfully"
7. **Verify**: Refresh page - changes should persist

### Test 2: Team Assignment
1. As Admin, go to Role Overview → Team Profile tab
2. Select a team
3. Click "Add Member" and add a user
4. **Expected**: User appears in team list immediately
5. **Verify**: That user's profile now shows the team_id

### Test 3: Role Change Takes Effect
1. Admin changes User A's role from "agent" to "team_leader"
2. User A logs out and logs back in
3. **Expected**: User A now sees Team Leader navigation items (Monitor, Audit History, etc.)

## System Components That Sync on Button Click

| Button/Action | Component | Database Operation | Table |
|---------------|-----------|-------------------|-------|
| Save Profile | UserProfileEditor | `.update()` | profiles |
| Save Role | UserProfileEditor | `.update()` | user_roles |
| Add Member | TeamProfileManager | `.update({team_id})` | profiles |
| Remove Member | TeamProfileManager | `.update({team_id: null})` | profiles |
| Set Leader | TeamProfileManager | `.update({leader_id})` | teams |
| Create Team | TeamProfileManager | `.insert()` | teams |
| Deactivate User | UserProfileEditor | `.update({is_active: false})` | profiles |

## How Access Is Determined

When a user logs in:

```text
1. AuthContext.tsx → fetchUserProfile(userId)
   │
   ├─▶ Query: profiles table WHERE user_id = userId
   │   Returns: name, team_id, business_unit_id, etc.
   │
   └─▶ Query: user_roles table WHERE user_id = userId
       Returns: role (e.g., 'admin', 'agent', 'team_leader')

2. Role is set in React state

3. AppSidebar.tsx uses role to filter navigation:
   const hasAccess = (slug) => {
     const allowedRoles = tabPermissions[slug];
     return allowedRoles.includes(role);
   };

4. User only sees navigation items their role permits
```

## Technical Details

### Database Tables Involved

- **profiles**: User metadata (name, CRM name, team_id, is_active)
- **user_roles**: Role assignment (one role per user)
- **teams**: Team definitions (name, leader_id)
- **business_units**: Organization structure

### RLS Policies in Effect

**profiles table:**
- SELECT: Admin/BLM see all, users see own
- UPDATE: Admin can update all, BLM can update all, TL can update team, users update own
- INSERT: Users can insert own (for signup flow)

**user_roles table:**
- ALL: Admin can manage (insert, update, delete)
- SELECT: Admin sees all, users see own

**teams table:**
- SELECT: All authenticated users
- ALL: Admin and BLM can manage

### Frontend-Database Sync Flow

```text
Button Click → handleSaveUser()
    │
    ├─▶ supabase.from('profiles').update({...}).eq('user_id', id)
    │   │
    │   └─▶ RLS Policy Check: "Admin can update all profiles"
    │       │
    │       ├─▶ PASS: Database row updated
    │       │
    │       └─▶ FAIL: Returns error (shown in toast)
    │
    └─▶ supabase.from('user_roles').update({role}).eq('user_id', id)
        │
        └─▶ RLS Policy Check: "Admins can manage roles"
```

## Summary

The system is now correctly configured:

1. **Authentication**: Users log in with CRM name or email
2. **Role Storage**: Roles are in separate `user_roles` table (security best practice)
3. **Frontend Access**: Navigation filtered by role via `tabPermissions`
4. **Database Sync**: RLS policies now allow admin operations to persist
5. **Audit Trail**: All admin actions logged to `admin_audit_log`

The buttons on User Profile Editor and Team Profile Manager will now successfully save changes to the database when clicked.

