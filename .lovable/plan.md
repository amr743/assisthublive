
# 51Talk Platform Enhancement - Role Overview, Planner & UI Updates

## Overview

This plan implements major platform enhancements including: the Role Overview credential system, organizational hierarchy visualization, AI-powered Planner/Daily Game Plan, UI improvements, and comprehensive access control updates.

---

## Part 1: Database Schema Updates

### 1.1 Profile Enhancements
```sql
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS crm_name text UNIQUE;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS recovery_email text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS fiftyone_email text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS position text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS must_reset_password boolean DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS business_unit_id uuid;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS quality_supervisor_id uuid REFERENCES profiles(user_id);
```

### 1.2 New Role Types
Add new roles to the `app_role` enum:
- `quality_supervisor` (new role under L&D)

### 1.3 Business Units Table
```sql
CREATE TABLE public.business_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  manager_id uuid REFERENCES profiles(user_id),
  created_at timestamptz DEFAULT now()
);
```

### 1.4 Daily Game Plan Tables
```sql
CREATE TABLE public.daily_game_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(user_id),
  created_by uuid NOT NULL REFERENCES profiles(user_id),
  plan_date date NOT NULL,
  plan_rules jsonb DEFAULT '{}', -- Pool percentages, etc.
  generated_tasks jsonb DEFAULT '[]',
  status text DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE public.game_plan_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid REFERENCES daily_game_plans(id),
  task_type text NOT NULL, -- 'lead_work', 'follow_up', 'manual', 'ticket'
  title text NOT NULL,
  description text,
  customer_id uuid REFERENCES customers(id),
  pool_category text, -- '0', '1-7', '8+', etc.
  priority integer DEFAULT 0,
  scheduled_time time,
  due_at timestamptz,
  status text DEFAULT 'pending', -- 'pending', 'in_progress', 'completed', 'carried_over'
  completed_at timestamptz,
  alarm_enabled boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);
```

### 1.5 Admin Keys Table (for secure admin login)
```sql
CREATE TABLE public.admin_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key_hash text NOT NULL,
  created_at timestamptz DEFAULT now(),
  last_used_at timestamptz,
  is_active boolean DEFAULT true
);
```

---

## Part 2: Role Overview Tab Implementation

### 2.1 Access Control
- **Admin**: Full access - Create credentials, view hierarchy, manage all users
- **Operation Manager**: Move agents between teams within their business unit
- **Business Line Manager**: Move agents AND team leaders between business units

### 2.2 Admin Credential Creation Form
Create `CreateCredentialsDialog.tsx` with fields:
- Employee Name
- CRM Name (becomes username)
- Position/Role
- 51Talk Email Address
- Gmail (Recovery)
- Access Level (role selection)
- Generate Temporary Password button

### 2.3 Edge Function: `create-user-credentials`
```typescript
// Creates user in Supabase Auth
// Sets up profile with CRM name as username
// Generates temporary password
// Marks must_reset_password = true
// Returns credentials for display
```

### 2.4 Organizational Hierarchy Diagram
Interactive tree visualization showing:
```text
Business Line Manager
├── Operations
│   └── Operation Manager(s)
│       └── Team Leader(s)
│           ├── Coach(es)
│           │   └── Basic Agents
│           └── Senior Agent(s)
│               └── Basic Agents
├── Workforce Management
│   ├── Admin
│   ├── Real-time Analyst
│   └── Reporting Team
└── L&D (Learning & Development)
    ├── L&D Management
    ├── Training Management
    │   └── Trainer(s)
    │       └── Trainee(s)
    └── Quality Management
        └── Quality Supervisor
            └── Quality Analyst(s)
```

### 2.5 Agent Movement Features
- **OM View**: Drag/drop or select interface to move agents between teams
- **BLM View**: Same + ability to move team leaders between business units

---

## Part 3: Admin Login Interface

### 3.1 Admin Key Login Page
Create `AdminLogin.tsx`:
- Simple interface asking only for "Admin Key"
- Admin key: `admin4`
- On success: authenticates as admin user
- Separate toggle to switch between regular login and admin login

### 3.2 Edge Function: `admin-key-login`
```typescript
// Validates admin key against hashed stored value
// Returns admin session token
// Logs admin access for audit
```

### 3.3 First-Time Password Reset
- After first login with temporary password
- Force password reset flow
- Update `must_reset_password` to false after completion

---

## Part 4: Planner / Daily Game Plan

### 4.1 Tab Naming by Role
| Role | Tab Name |
|------|----------|
| Agent / Trainee | My Daily Workflow |
| Senior / Coach / TL+ | Planner |

### 4.2 Planner Features by Role

**Agent/Trainee View**:
- View their daily game plan
- See lead lists grouped by pool (0, 1-7, 8+, etc.)
- Task checklist with due times
- Task completion tracking
- Alarm notifications

**Senior/Coach View**:
- Own game plan + small team's game plans
- Can assign manual tasks to small team

**Team Leader View**:
- AI chat interface to generate plans
- View/edit all team game plans
- Assign manual tasks
- Monitor task completion

**Management View (OM/BLM/Admin)**:
- Generate plans for multiple levels
- Dashboard view of all game plans
- Completion tracking across teams

### 4.3 AI Game Plan Generator Edge Function: `generate-game-plan`
```typescript
// Input: rules (pool percentages, manual tasks)
// Process:
// 1. Access leads database
// 2. Calculate lead distribution per pool
// 3. Consider existing tickets and follow-ups
// 4. Include manual tasks
// 5. Schedule with time slots
// Output: Structured daily plan with tasks
```

### 4.4 Integration Points
- **Home Page**: Active task display from game plan
- **Leads Database**: Pull customer IDs by pool category
- **Tickets**: Include pending ticket due dates
- **Follow-ups**: Include scheduled follow-ups

### 4.5 Alarm System
- Browser notifications for task due times
- Sound alerts (opt-in in settings)
- Visual indicators (yellow = overdue/incomplete)

### 4.6 Carryover Logic
- Incomplete tasks at end of day marked "carried_over"
- AI includes carried tasks in next day's plan

---

## Part 5: Web Rater Enhancement

### 5.1 Web Rater AI Integration
Transform into AI-powered research tool:
- Chat interface for queries
- Searches worldwide web for:
  - 51Talk information
  - English learning resources
  - Cambridge courses
  - CEFR levels
  - Educational content

### 5.2 Edge Function: `web-rater-search`
Uses web search capabilities to find relevant learning content.

### 5.3 Access: Available to ALL users

---

## Part 6: Access Control Updates

### 6.1 Tab Permission Matrix

| Tab | Agent | Trainee | Sr/Coach | TL | Quality | Trainer | OM | BLM | Admin | RTA | Reporting |
|-----|-------|---------|----------|----|---------|---------|----|-----|-------|-----|-----------|
| Home | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y |
| Start Live Call | Y | Y | Y | Y | Y | Y | Y | Y | Y | - | - |
| Monitor | - | - | Y | Y | Y | Y | Y | Y | Y | - | - |
| Metrics Dashboard | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y |
| Web Rater | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y |
| Coaching Hub | Y | Y | Y | Y | Y | Y | Y | Y | Y | - | - |
| Tickets/My Requests | Y | Y | Y | Y | Y | Y | Y | Y | Y | - | - |
| Audit History | - | - | Y | Y | Y | Y | Y | Y | Y | - | - |
| Customer Feedback | - | - | - | Y | Y | Y | Y | Y | Y | - | - |
| Knowledge Base | Y | Y | Y | Y | Y | Y | Y | Y | Y | - | - |
| 51Talk Assist | Y | Y | Y | Y | Y | Y | Y | Y | Y | - | - |
| Role Overview | - | - | - | - | - | - | Y | Y | Y | - | - |
| Planner/My Daily Workflow | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y |
| System Settings | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y |
| SharePoint Database | - | - | - | - | Y | Y | - | - | Y | Y | Y |

### 6.2 Settings - Data Management Access
Only visible to: Admin, BLM, Real-time Analyst, Reporting Team

---

## Part 7: UI/Header Improvements

### 7.1 Header Changes
Remove:
- Role badge/indicator

Add:
- Universal search bar
- User's actual name (from profile)
- Language toggle (EN/CN)

### 7.2 Sidebar Updates
- Move AUX status selector to sidebar footer (next to user profile)
- Remove status selector from header

### 7.3 Language Support
- Add `i18n` context or state for language switching
- Support English and Chinese
- Toggle button in header

### 7.4 Theme/Appearance
- Immediate theme deployment on change
- Additional mode options (light, dark, system, high-contrast)

---

## Part 8: Component Architecture

### New Components
```text
src/components/role-overview/
├── CreateCredentialsDialog.tsx
├── OrganizationHierarchy.tsx
├── AgentMovePanel.tsx
├── TeamLeaderMovePanel.tsx
└── UserManagementTable.tsx

src/components/planner/
├── GamePlanGenerator.tsx
├── DailyTaskList.tsx
├── LeadPoolDisplay.tsx
├── TaskAlarmSystem.tsx
├── ManualTaskAssigner.tsx
└── PlannerDashboard.tsx

src/components/layout/
├── UniversalSearch.tsx
├── LanguageToggle.tsx
└── UserStatusInSidebar.tsx

src/pages/
├── AdminLogin.tsx
├── PasswordReset.tsx
└── MyDailyWorkflow.tsx (alias for agents)
```

### Edge Functions
```text
supabase/functions/
├── create-user-credentials/index.ts
├── admin-key-login/index.ts
├── generate-game-plan/index.ts
├── web-rater-search/index.ts
└── task-alarm-notification/index.ts
```

---

## Part 9: Implementation Order

### Phase 1: Database & Core Infrastructure
1. Database migrations (new tables, columns)
2. RLS policies for new tables
3. Update app_role enum

### Phase 2: Authentication Updates
4. Create AdminLogin.tsx page
5. Implement admin-key-login edge function
6. Add password reset flow for first-time logins
7. Update routing in App.tsx

### Phase 3: Role Overview
8. Implement CreateCredentialsDialog
9. Build OrganizationHierarchy visualization
10. Implement create-user-credentials edge function
11. Add agent/TL movement features for OM/BLM

### Phase 4: Access Control Updates
12. Update AppSidebar.tsx tabPermissions
13. Implement role-based tab naming
14. Update SystemSettings with role-based sections

### Phase 5: UI/Header Updates
15. Remove role badge from header
16. Add UniversalSearch component
17. Add LanguageToggle
18. Display user name in header
19. Move StatusSelector to sidebar

### Phase 6: Planner/Daily Game Plan
20. Build GamePlanGenerator AI interface
21. Implement generate-game-plan edge function
22. Create DailyTaskList and LeadPoolDisplay
23. Implement alarm system
24. Build PlannerDashboard for managers
25. Integrate with Home page

### Phase 7: Web Rater Enhancement
26. Transform WebRater to AI search interface
27. Implement web-rater-search edge function

### Phase 8: Final Polish
28. Language/i18n implementation
29. Theme improvements
30. Testing across all role types

---

## Part 10: Files to Create/Modify

| File | Action | Description |
|------|--------|-------------|
| Database migration | CREATE | New tables, columns, enum updates |
| `src/pages/AdminLogin.tsx` | CREATE | Admin key login interface |
| `src/pages/PasswordReset.tsx` | CREATE | First-time password reset |
| `src/pages/RoleOverview.tsx` | REWRITE | Full credential system + hierarchy |
| `src/pages/Planner.tsx` | REWRITE | AI game plan generator |
| `src/pages/WebRater.tsx` | REWRITE | AI web search tool |
| `src/pages/SystemSettings.tsx` | UPDATE | Role-based sections |
| `src/components/layout/AppSidebar.tsx` | UPDATE | Permissions, status selector |
| `src/components/layout/MainLayout.tsx` | UPDATE | Header redesign |
| `src/components/role-overview/*` | CREATE | Credential/hierarchy components |
| `src/components/planner/*` | CREATE | Game plan components |
| `src/contexts/LanguageContext.tsx` | CREATE | i18n support |
| `supabase/functions/create-user-credentials/` | CREATE | User creation |
| `supabase/functions/admin-key-login/` | CREATE | Admin authentication |
| `supabase/functions/generate-game-plan/` | CREATE | AI plan generation |
| `supabase/functions/web-rater-search/` | CREATE | Web search AI |

---

## Technical Notes

### Security Considerations
- Admin key stored as bcrypt hash in database (not hardcoded)
- Temporary passwords generated securely via Supabase
- CRM name uniqueness enforced at database level
- Role changes logged for audit

### AI Integration
- Planner uses Lovable AI for game plan generation
- Web Rater uses Lovable AI for web search synthesis
- All AI calls go through edge functions

### Performance
- Game plans cached daily
- Alarm system uses browser's Notification API
- Hierarchy diagram uses lazy loading for large organizations
