

# Comprehensive Feature Implementation Plan

This is a large-scope implementation covering 8 major feature areas. Due to the complexity, I will implement them in 4 sequential phases to ensure stability at each step.

---

## Phase 1: User Creation + "My Customers" Tab + Leads Smart Sync ✅ COMPLETED

### 1A. Create 51chenling001 (Sophie) as BLM ✅
- Created via create-user-credentials edge function
- Email: 51chenling001@assisthub.live
- Assigned as manager of "51talk Youth LOB" business unit

### 1B. "My Customers" Tab ✅
- Created `src/pages/MyCustomers.tsx` with searchable, sortable customer table
- Route `/my-customers` added to App.tsx
- "My Customers" added to sidebar navigation for all relevant roles
- Pool-based stats cards (Zero Pool, Pool 1-7, Pool 8+)
- Links to customer profile and start live call

### 1C. Leads Database Smart Sync on Import ✅
- LeadsImporter now has 2-phase import: leads → customer profile sync
- Looks up CRM names in profiles to find user_id
- Auto-creates customer profiles for new students
- Updates existing profiles with fresh student_level and class_consumption_pct

### 1D. Link Customer Search to Leads Database ✅
- CustomerSearch falls back to `search_lead_by_student_id` RPC when not found in customers
- Shows lead data preview with option to create profile from lead

---

## Phase 2: Planner Overhaul -- Pool-Based Tasks, Plan Publishing, Coaching Integration

### 2A. Pool-Based Task Generation with Lead Breakdown

When a plan specifies "70% zero pool", the `generate-game-plan` edge function will:
1. Query `leads_database` for students assigned to the target user's CRM name
2. Filter by the specified pool category (based on `class_consumption_this_month`)
3. Calculate 70% of the total zero-pool students
4. Create task action items listing specific Student IDs to contact
5. Store the breakdown in the task's `description` field as a structured list

Pool mapping logic:
- Pool 0 = class_consumption_this_month == 0
- Pool 1-7 = class_consumption_this_month between 1 and 7
- Pool 8+ = class_consumption_this_month >= 8

### 2B. Plan Publishing (Team Leader to Team)

Add "Publish to Team" functionality to the Planner:
- Team Leaders create a plan template with pool distributions and task rules
- On publish, the system generates individual plans for each team member (or selected members)
- "Exclude agents" checkbox list allows TLs to exclude specific agents
- Senior Agents get a similar "Publish to Small Team" option, limited to their assigned small team members
- Published plans appear in each agent's "My Daily Workflow" tab

### 2C. Follow-Up Auto-Inclusion

Modify `generate-game-plan` edge function:
- Check `customers.follow_up_plan`, `follow_up_day`, and `follow_up_time` for all customers assigned to the user
- If today matches the follow-up day, automatically insert a follow-up task with the customer's scheduled time
- These follow-up tasks take priority over pool-based tasks in the daily schedule

### 2D. Coaching Ticket & Ticket Auto-Integration

Modify `generate-game-plan` edge function:
- Query `coaching_tickets` where `agent_id = target_user` and `status = 'pending'`
- Auto-add coaching sessions as booked tasks for BOTH the agent AND the coach/TL
- Query `tickets` where `assigned_to = target_user` and status is open/in_progress
- Auto-add ticket handling tasks to the daily plan
- These appear as locked/booked time slots in the schedule

### 2E. "My Game Plan" Tab for Seniors/TLs

In the Planner page:
- Seniors and TLs see "My Game Plan" (their personal plan) and "Team Plans" (plans they manage)
- Seniors can create/update plans for their small team or receive plans from TL
- TLs can create/update plans for the entire team
- All changes sync bidirectionally through the database

### Frontend Changes (Phase 2)

```text
Files to modify:
- src/pages/Planner.tsx -- Add publish flow, exclude agents, team plan view
- src/components/planner/AIPlannerChat.tsx -- Pool-based prompts
- src/components/planner/TargetUserSelector.tsx -- Multi-select for team publishing
- supabase/functions/generate-game-plan/index.ts -- Pool logic, coaching integration
```

---

## Phase 3: Notifications, Calendar, Action Audit, Productivity KPI

### 3A. Notification System

Create a `notifications` table and notification bell component:

```text
Table: notifications
- id (uuid)
- user_id (uuid) -- recipient
- title (text)
- message (text)
- type (text) -- 'task_due', 'plan_published', 'ticket_assigned', 'coaching_booked', 'system'
- source_type (text) -- 'game_plan_tasks', 'tickets', 'coaching_tickets'
- source_id (uuid)
- is_read (boolean, default false)
- created_at (timestamp)
```

- Add a `NotificationBell` component to the main layout header showing unread count
- Notifications are created automatically when:
  - A plan is published to a user
  - A task becomes overdue
  - A ticket is assigned
  - A coaching session is booked
  - Follow-up is due

### 3B. Sound Alerts

- When a notification arrives or a task becomes due, play a browser audio alert
- Respect the user's `sound_alerts` setting from `user_settings`
- Use the Web Audio API for lightweight notification sounds

### 3C. Calendar Integration

- Add a calendar view component to the Planner page showing tasks as events
- Tasks from `game_plan_tasks` are displayed as calendar events with times
- Coaching sessions and follow-ups appear as booked slots
- Uses the existing `react-day-picker` and custom time-slot rendering

### 3D. Action Audit Logging

Create a client-side audit middleware:

```text
Table: user_action_log
- id (uuid)
- user_id (uuid)
- action_type (text) -- 'button_click', 'form_submit', 'navigation', 'data_change'
- action_detail (text) -- human-readable description
- target_entity (text) -- 'ticket', 'customer', 'task', 'coaching'
- target_id (uuid)
- metadata (jsonb) -- additional context
- created_at (timestamp with time zone)
```

- Create a `useAuditLog` hook that components call when actions are taken
- Key actions logged: create/update/delete of tickets, customer profiles, plans, coaching tickets, status changes, and remarks
- All logs include timestamp and user ID
- Admin can view logs in the existing Admin Dashboard Activity History tab

### 3E. Productivity KPI on Metrics Dashboard

Add a "Productivity" tab to MetricsDashboard for Team Leaders and above:
- Reads from `task_productivity_metrics` table
- Shows per-agent: tasks planned vs completed, on-time rate, duration variance
- Aggregated view for team/small-team levels
- Trend chart showing daily productivity scores over time

---

## Phase 4: Chinese Language, TTS, Organization Display

### 4A. Full Chinese Language Activation

The translations infrastructure already exists. Extend it:
- Add Chinese translations for ALL page-level titles, section headers, button labels, and form fields across all pages (Dashboard, Planner, Tickets, Monitor, etc.)
- When Chinese is selected in Language Settings, the entire UI switches language immediately
- Ensure the sidebar, page headers, card titles, and action buttons all use `t()` function

### 4B. TTS Smart Speech on Web Rater and 51Talk Assist

Both pages already have `TextToSpeechButton` integrated. Enhancements:
- Ensure TTS buttons are visible and enabled by default for all users
- Add a persistent mute/unmute toggle per user (stored in `user_settings`)
- When muted globally, TTS buttons are hidden across the app
- Auto-play option: when enabled, new AI responses are automatically read aloud

### 4C. Organization Hierarchy Display

On the Role Overview page (`src/pages/RoleOverview.tsx`), display the organizational tree:

```text
51talk Adults LOB (Emma Zhu - zhujunyi)
  ME EGLP (Sophie - 51chenling001)
    ME EGLP-Adult-01 (Amr Wael - EGLP-AmrWael)
      Prim Team (yehia adel - EGLP-yehiaad, Senior)
        - EGLP-suhailaabuelmagd (New Agent)
        - EGLP-saharsaleh (New Agent)
        - EGLP-mohammednajdy (New Agent)
      Alpha Team (Hassan Ibrahim - EGLP-Hassan01, Senior)
        - EGLP-azzasoliman (New Agent)
        - EGLP-emanelgamal (New Agent)
        - EGLP-eslammohamed (New Agent)
      Independent Agents (Tenured)
        - EGLP-amiraabd
        - EGLP-ibrahimmag

51talk Youth LOB (Sophie - 51chenling001)
  (managed by 51zhangmanlin001 - Lynn, Team Leader)
```

---

## File Changes Summary

| File | Action | Phase |
|------|--------|-------|
| Database migration (notifications, user_action_log, customers update) | CREATE | 1,3 |
| `src/pages/MyCustomers.tsx` | CREATE | 1 |
| `src/App.tsx` | MODIFY (add route) | 1 |
| `src/components/layout/AppSidebar.tsx` | MODIFY (add nav item) | 1 |
| `src/components/sharepoint/LeadsImporter.tsx` | MODIFY (smart sync) | 1 |
| `src/components/live-call/CustomerSearch.tsx` | MODIFY (leads lookup) | 1 |
| `src/pages/Planner.tsx` | MODIFY (publish, calendar) | 2 |
| `supabase/functions/generate-game-plan/index.ts` | MODIFY (pool logic, coaching) | 2 |
| `src/components/planner/TeamPlanPublisher.tsx` | CREATE | 2 |
| `src/components/layout/NotificationBell.tsx` | CREATE | 3 |
| `src/components/layout/MainLayout.tsx` | MODIFY (add notification bell) | 3 |
| `src/hooks/useAuditLog.ts` | CREATE | 3 |
| `src/pages/MetricsDashboard.tsx` | MODIFY (productivity tab) | 3 |
| `src/components/dashboard/ProductivityKPIView.tsx` | CREATE | 3 |
| `src/i18n/translations.ts` | MODIFY (expand Chinese) | 4 |
| `src/hooks/useTranslation.tsx` | MODIFY (expand Chinese) | 4 |
| `src/pages/RoleOverview.tsx` | MODIFY (org tree) | 4 |
| Multiple page files | MODIFY (add t() calls) | 4 |

---

## Implementation Order

I will implement these in the order listed (Phase 1 through 4). After each phase, the system will be functional and testable. Phase 1 is the foundation (customers + leads), Phase 2 builds the planner intelligence, Phase 3 adds monitoring infrastructure, and Phase 4 completes the UI polish.

