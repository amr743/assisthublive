
# Comprehensive Platform Enhancement Plan

## Overview
This plan addresses Role Overview refinements, access control updates, UI/header improvements, Planner renaming, and Settings restrictions based on your detailed specifications.

---

## Part 1: Access Control Matrix Updates

### Tab Permission Changes in AppSidebar.tsx

| Tab | Updated Permissions |
|-----|---------------------|
| Monitor | Remove `agent` - basic agents should NOT see Monitor |
| Web Rater | Add ALL roles - available to everyone |
| Planner | Rename dynamically: "My Daily Workflow" for agent/trainee |
| Role Overview | Only `admin`, `operation_manager`, `business_line_manager` |
| Customer Feedback | Remove `senior_agent`, `coach` - management only |
| SharePoint Database | Add `realtime_analyst` - they can import Excel files |

### Reporting Team & RTA Specific Access
- **Reporting Team**: Only see Metrics Dashboard and Planner (view only)
- **Real-time Analyst**: Same as Reporting + can import Excel files in SharePoint Database

---

## Part 2: Role Overview Enhancements

### Admin-Only Credential Creation
- Keep `canCreateCredentials = role === 'admin'` check (already correct)
- Ensure "Create Credentials" button only shows for admin

### OM Movement Capabilities
- Operation Manager can move agents between teams within their business unit
- Add team selection filter to show only teams in their business unit

### BLM Movement Capabilities
- Business Line Manager can move agents AND team leaders between business units
- Add business unit selector for cross-unit transfers

### Organization Hierarchy Updates
Add Quality Supervisor role under Quality Management:
```text
Quality Management
└── Quality Supervisor
    └── Quality Analyst(s)
```

---

## Part 3: Admin Login System

### AdminLogin.tsx Updates
- Already created with admin key input
- Admin key: `admin4` (stored as hash in database)
- Secure edge function validates key

### Auth Flow Integration
- Add route `/admin-login` in App.tsx
- Toggle between regular login and admin login
- After admin login, redirect to dashboard

---

## Part 4: Planner Tab Renaming

### Dynamic Tab Name in AppSidebar.tsx
```typescript
{
  title: 'Planner',
  url: '/planner',
  icon: Calendar,
  slug: 'planner',
  dynamicTitle: (role) => ['agent', 'trainee'].includes(role) ? 'My Daily Workflow' : 'Planner'
}
```

### Planner.tsx Page Title
Already implemented - uses `isBasicAgent` check to show "My Daily Workflow" for agents/trainees.

---

## Part 5: System Settings - Data Management Restriction

### Role-Based Section Visibility
Only show Data Management section to:
- Admin
- Business Line Manager
- Real-time Analyst
- Reporting Team

Hide from: Operation Manager, Team Leader, Coach, Senior Agent, Agent, Trainee, Trainer, Quality, L&D Management

---

## Part 6: UI/Header Improvements

### MainLayout.tsx Changes

**Remove:**
- Role badge from header
- Status selector from header (move to sidebar)

**Add:**
- Universal search bar (CMD+K functionality)
- User's actual name from profile
- Language toggle (EN/CN)
- Keep dev role switcher (for testing only)
- Keep notification bell

### AppSidebar.tsx Updates

**Sidebar Footer Changes:**
- Keep user avatar and name
- Add status selector next to user profile
- Keep sign out option

---

## Part 7: Files to Modify

| File | Changes |
|------|---------|
| `src/components/layout/AppSidebar.tsx` | Update tabPermissions, add Planner dynamic title, add StatusSelector to footer |
| `src/components/layout/MainLayout.tsx` | Remove role badge, add UniversalSearch, add LanguageToggle, display user name, remove StatusSelector |
| `src/pages/SystemSettings.tsx` | Add role-based visibility for Data Management section |
| `src/pages/RoleOverview.tsx` | Enhance movement features for OM and BLM |
| `src/components/role-overview/OrganizationHierarchy.tsx` | Add Quality Supervisor under Quality Management |
| `src/App.tsx` | Add AdminLogin route |

---

## Part 8: Updated Tab Permission Matrix

```typescript
const tabPermissions: Record<string, AppRole[]> = {
  'start-live-call': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  
  // UPDATED: Remove 'agent' from monitor
  'monitor': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'quality'],
  
  'metrics-dashboard': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'realtime_analyst', 'reporting_team', 'lnd_management', 'trainer', 'trainee', 'quality'],
  
  // UPDATED: Available to ALL roles
  'web-rater': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'realtime_analyst', 'reporting_team', 'lnd_management', 'trainer', 'trainee', 'quality'],
  
  'coaching-hub': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  
  'tickets': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  
  'audit-history': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'quality'],
  
  // UPDATED: Remove senior_agent and coach
  'customer-feedback': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'reporting_team', 'lnd_management', 'trainer', 'quality'],
  
  'knowledge-base': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  
  '51talk-assist': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  
  'role-overview': ['admin', 'business_line_manager', 'operation_manager'],
  
  // Available to all (with dynamic naming)
  'planner': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'realtime_analyst', 'reporting_team', 'lnd_management', 'trainer', 'trainee', 'quality'],
  
  'system-settings': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'realtime_analyst', 'reporting_team', 'lnd_management', 'trainer', 'trainee', 'quality'],
  
  // UPDATED: Add realtime_analyst
  'sharepoint-database': ['admin', 'trainer', 'quality', 'reporting_team', 'realtime_analyst'],
};
```

---

## Part 9: Header Layout Structure

```text
Header (after changes):
┌─────────────────────────────────────────────────────────────────────────┐
│ [Sidebar Toggle]  [Universal Search Bar (CMD+K)]     [User Name] [EN/CN] [Bell] [Dev Role Switcher] │
└─────────────────────────────────────────────────────────────────────────┘

Sidebar Footer (after changes):
┌─────────────────────────────────────────────────────────────────────────┐
│ [Avatar] [User Name] [Status Selector ▼] [Sign Out ▼]                   │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Part 10: Implementation Order

1. **App.tsx** - Add AdminLogin route
2. **AppSidebar.tsx** - Update permissions, add dynamic Planner title, integrate StatusSelector in footer
3. **MainLayout.tsx** - Redesign header with search, name, language toggle; remove role badge and status selector
4. **SystemSettings.tsx** - Add role-based Data Management visibility
5. **OrganizationHierarchy.tsx** - Add Quality Supervisor node
6. **RoleOverview.tsx** - Enhance OM/BLM movement capabilities

---

## Technical Notes

### Security
- Admin key validated server-side via edge function (already implemented)
- CRM name used as login identifier
- Temporary password reset flow enforced on first login

### Performance
- Universal search uses local filtering + debounced API calls
- Language toggle stores preference in localStorage
- Status selector updates immediately with optimistic UI

### Data Flow for Agent Movement
- OM: Filter teams by their business_unit_id
- BLM: Show all teams across all business units
- Both use existing `handleMoveAgent` function with additional business unit checks
