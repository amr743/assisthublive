
# Organizational Hierarchy Database Implementation

## Role Structure Overview

Based on your description, here is the complete organizational hierarchy:

```text
Business Line Manager (Top Level)
├── Operation Manager
│   └── Team Leader
│       ├── Agent
│       ├── Coach
│       └── Senior Agent
├── Admin (direct report)
├── Real-time Analyst (direct report)
├── Reporting Team (direct report)
└── L&D Management
    ├── Trainer
    │   └── Trainee
    └── Quality
```

## All Positions (13 roles)
1. business_line_manager
2. operation_manager
3. team_leader
4. agent
5. coach
6. senior_agent
7. admin
8. realtime_analyst
9. reporting_team
10. lnd_management (L&D Management)
11. trainer
12. trainee
13. quality

---

## Implementation Steps

### 1. Database Migration

**Create new app_role enum with all 13 positions:**
- Drop existing enum and recreate with all positions
- Migrate existing users (map old roles to new ones)

**Create role hierarchy table:**
- Store reporting relationships
- Enable queries like "who reports to whom"

**Update helper functions:**
- `role_level()` - Returns hierarchy level for each role
- `has_role()` - Check if user has specific role
- `get_reports_to()` - Get the role a position reports to

**Update RLS policies:**
- Admin: Full system access
- Business Line Manager: View all data under their line
- Operation Manager: View operation data
- Team Leader: View team data
- L&D Management: View training/quality data
- Other roles: Own data access

### 2. Remove Authentication Page

**Files to delete:**
- `src/pages/Auth.tsx`

**Files to update:**
- `src/App.tsx` - Remove Auth route, update routing logic
- Will build new login interface later as requested

### 3. Frontend Updates

**Update AuthContext.tsx:**
- Expand AppRole type to include all 13 roles
- Update default role to 'agent'

**Update AppSidebar.tsx:**
- New navigation permissions based on role hierarchy
- Role-specific menu items

**Update MainLayout.tsx:**
- Badge colors for all 13 roles
- Role display labels

---

## Technical Details

### Role Hierarchy Table Schema
```text
role_hierarchy table:
- id (uuid, primary key)
- role (app_role, unique)
- reports_to (app_role, nullable - null for top level)
- level (integer - hierarchy depth)
```

### Navigation Permissions Matrix

| Page | Roles with Access |
|------|-------------------|
| Dashboard | All roles |
| Calls | All operations roles |
| Coaching | coach, team_leader, operation_manager, business_line_manager, lnd_management |
| Team | team_leader, operation_manager, business_line_manager, admin |
| Tasks | All roles |
| Analytics | operation_manager, business_line_manager, admin, reporting_team |
| Training | trainer, trainee, lnd_management, business_line_manager |
| Quality | quality, lnd_management, business_line_manager |
| Settings | All roles (own settings) |
| Admin Panel | admin only |

### Role Colors
- business_line_manager: Purple
- operation_manager: Blue
- team_leader: Cyan
- admin: Red
- lnd_management: Orange
- trainer: Yellow
- quality: Pink
- realtime_analyst: Green
- reporting_team: Indigo
- coach: Teal
- senior_agent: Slate
- agent: Gray
- trainee: Amber

---

## Files to Modify

1. **New migration** - Complete role system rebuild
2. `src/contexts/AuthContext.tsx` - 13 role types
3. `src/components/layout/AppSidebar.tsx` - Navigation permissions
4. `src/components/layout/MainLayout.tsx` - Role badges and colors
5. `src/App.tsx` - Remove Auth route
6. **Delete** `src/pages/Auth.tsx` - As requested

## Next Steps After Implementation

1. Build new custom login interface (as you mentioned)
2. Create role assignment admin panel
3. Implement team/department assignment features
