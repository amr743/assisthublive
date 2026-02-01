
# Database Role Expansion Plan

## Overview
Expand the existing 3-role system (agent, team_leader, manager) to a 7-role hierarchy for the call center application.

## New Role Hierarchy (highest to lowest)
1. **admin** - Full system access
2. **business_line_manager** - Business-level oversight
3. **operation_manager** - Operations management
4. **team_leader** - Team management
5. **coach** - Agent coaching and development
6. **senior_agent** - Experienced agent with limited leadership
7. **agent** - Standard agent (default role)

## Security Note
The admin role will be assigned through database management, not through a hardcoded key. Using hardcoded credentials like "admin4" is a security vulnerability that allows privilege escalation attacks. Instead, an admin will be created by directly inserting a role into the `user_roles` table via the backend.

---

## Implementation Steps

### 1. Database Migration
Update the PostgreSQL enum and RLS policies:

- Drop and recreate `app_role` enum with all 7 roles
- Update the `has_role` function to work with new roles
- Create a `has_role_or_higher` helper function for hierarchical checks
- Update RLS policies for proper access control:
  - **admin**: Full CRUD on all tables
  - **business_line_manager/operation_manager**: View all data, manage teams
  - **team_leader/coach**: View team data, coaching access
  - **senior_agent**: Limited team visibility
  - **agent**: Own data only
- Update `handle_new_user` trigger (new users default to 'agent')

### 2. Frontend Type Updates
Update `src/contexts/AuthContext.tsx`:
- Expand `AppRole` type to include all 7 roles
- Update default role handling

### 3. Navigation Permissions
Update `src/components/layout/AppSidebar.tsx`:
- Create permission mapping for each role:
  - **Dashboard**: All roles
  - **Calls**: All roles  
  - **Coaching**: coach, team_leader, operation_manager, business_line_manager, admin
  - **Team**: team_leader, operation_manager, business_line_manager, admin
  - **Tasks**: All roles
  - **Analytics**: operation_manager, business_line_manager, admin
  - **Settings**: All roles
- Update role labels for display

### 4. Layout Badge Updates
Update `src/components/layout/MainLayout.tsx`:
- Add role colors for all 7 roles
- Add role labels for all 7 roles

### 5. Page-Level Permissions
Update pages to check for appropriate roles:
- `Team.tsx`: Filter data based on role hierarchy
- `Analytics.tsx`: Restrict to management roles
- `Coaching.tsx`: Restrict to coaching and above roles

---

## Technical Details

### Database Migration SQL (simplified)
```text
-- 1. Create new enum type
CREATE TYPE public.app_role_new AS ENUM (
  'admin', 
  'business_line_manager', 
  'operation_manager', 
  'team_leader', 
  'coach', 
  'senior_agent', 
  'agent'
);

-- 2. Migrate existing data
ALTER TABLE user_roles 
  ALTER COLUMN role TYPE app_role_new 
  USING (CASE role::text 
    WHEN 'manager' THEN 'operation_manager'
    WHEN 'team_leader' THEN 'team_leader'
    ELSE 'agent'
  END)::app_role_new;

-- 3. Create hierarchy helper function
CREATE FUNCTION role_level(role app_role_new) RETURNS INT...

-- 4. Update RLS policies with hierarchy checks
```

### Role Permission Matrix
| Feature | admin | biz_mgr | ops_mgr | team_lead | coach | sr_agent | agent |
|---------|-------|---------|---------|-----------|-------|----------|-------|
| Dashboard | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Calls | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Coaching | Yes | Yes | Yes | Yes | Yes | No | No |
| Team | Yes | Yes | Yes | Yes | No | No | No |
| Analytics | Yes | Yes | Yes | No | No | No | No |
| User Mgmt | Yes | No | No | No | No | No | No |

---

## Files to Modify
1. **New migration file** - Database schema changes
2. `src/contexts/AuthContext.tsx` - Role type expansion
3. `src/components/layout/AppSidebar.tsx` - Navigation permissions
4. `src/components/layout/MainLayout.tsx` - Role badges
5. `src/pages/Team.tsx` - Role-based filtering
6. `src/pages/Coaching.tsx` - Access restrictions
7. `src/integrations/supabase/types.ts` - Will auto-update after migration

## Creating the First Admin
After migration, create an admin user by:
1. Sign up a new user normally
2. Use the backend SQL editor to update their role:
```sql
UPDATE user_roles SET role = 'admin' WHERE user_id = 'user-uuid-here';
```
