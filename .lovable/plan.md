
# Homepage & Planner Enhancement Plan

## Overview
This plan implements five major enhancements: (1) Last Customer Interactions showing up to 5 recent profile interactions, (2) Active Task integration with Daily Game Plan, (3) AI-powered Planner with time scheduling and target user selection, (4) Thread-based Important News with auto-generated system updates, and (5) Task time tracking with productivity measurement in Conformance.

---

## Part 1: Last Customer Interaction Enhancement

### Current State
- Shows only the last call from `calls` table
- Single interaction displayed
- No clickable navigation to customer profile

### New Implementation

**Database Changes:**
Create a new `customer_interactions` table to track all types of interactions:
- `id` (uuid, primary key)
- `user_id` (uuid, references auth.users)
- `customer_id` (uuid, references customers)
- `interaction_type` ('call' | 'remark' | 'follow_up')
- `source_id` (uuid, references the source record)
- `customer_name` (text, cached for display)
- `student_id` (text, cached for display)
- `created_at` (timestamp)

RLS Policies: Users can view their own interactions, management can view team interactions.

**Component Changes:**
1. Rename `LastInteractionCard.tsx` to `RecentInteractionsCard.tsx`
2. Update to display a list of up to 5 interactions
3. Each item shows: Customer Name, Student ID, Interaction Type badge, Timestamp
4. Clicking any item navigates to `/customer/{customer_id}`
5. Use ScrollArea for overflow handling

**Dashboard.tsx Updates:**
- Fetch from `customer_interactions` table ordered by `created_at DESC LIMIT 5`
- Replace single `lastCall` state with `recentInteractions` array

**Trigger Integration:**
Create database triggers to auto-insert into `customer_interactions`:
- When a call is started (`calls` INSERT with status='in_progress')
- When a remark is added (`customer_remarks` INSERT)

---

## Part 2: Active Task from Daily Game Plan

### Current State
- Fetches from `agent_tasks` table
- Shows any non-completed task

### New Implementation

**Dashboard.tsx Updates:**
- Change data source from `agent_tasks` to `game_plan_tasks`
- Filter by today's date and `status != 'completed'`
- Order by `scheduled_time` ASC, then `priority` ASC
- Show the task that is currently due (nearest scheduled_time)

**ActiveTaskCard.tsx Updates:**
- Update interface to include `scheduled_time`, `task_type`, `estimated_duration_minutes`
- Display scheduled time prominently
- Show task type badge (follow_up, lead_work, ticket, manual)
- Add progress indicator if multiple tasks exist

---

## Part 3: AI-Powered Planner Enhancement

### Current State
- Manual form-based plan generation
- No AI chat interface
- No time scheduling for tasks
- No target user selection for managers

### New Implementation

**Database Changes:**
Add columns to `game_plan_tasks`:
- `estimated_duration_minutes` (integer, default 30)
- `actual_start_time` (timestamp)
- `actual_end_time` (timestamp)
- `is_overdue` (boolean, computed)
- `rolled_from_date` (date, if task was carried over)
- `original_plan_id` (uuid, tracks original plan for rolled tasks)

Add columns to `daily_game_plans`:
- `target_user_crm_name` (text, for display)
- `ai_generated` (boolean, default false)
- `ai_prompt_used` (text, store the natural language input)

**New Components:**

1. **`AIPlannerChat.tsx`** - AI chat interface for plan generation
   - Text input field with voice recording option
   - Example prompts shown as quick buttons
   - Displays AI-parsed tasks for confirmation before saving
   - Uses Lovable AI (gemini-2.5-flash) for natural language parsing
   
2. **`TargetUserSelector.tsx`** - CRM name selector for managers
   - Only visible to managerial roles
   - Fetches team members from `profiles` via hierarchy
   - Searchable dropdown by CRM name
   - Shows user's team assignment

3. **`TaskTimeScheduler.tsx`** - Time picker for each task
   - Inline time selection for scheduled_time
   - Duration input (15/30/45/60 minutes presets + custom)
   - Visual timeline preview of the day

**Planner.tsx Updates:**
- Add "Generate Plan" button that opens `AIPlannerChat`
- For managers: Show `TargetUserSelector` in dialog
- For agents: Auto-target self, show as "My Daily Workflow"
- Update task display to show scheduled times and durations
- Add visual timeline view of the day

**Edge Function: `ai-generate-plan`**
- Accepts natural language input
- Uses Lovable AI to parse into structured tasks
- Returns array of tasks with titles, descriptions, estimated times
- Validates against pool categories and known task types

---

## Part 4: Thread-Based Important News

### Current State
- Simple announcements list from `announcements` table
- Manual creation only (by trainers/admins)
- No auto-generated system updates

### New Implementation

**Database Changes:**
Add columns to `announcements`:
- `thread_type` ('manual' | 'system_metrics' | 'system_knowledge' | 'system_plan')
- `source_table` (text, e.g., 'metrics_import_history', 'knowledge_articles')
- `source_id` (uuid, reference to source record)
- `team_id` (uuid, for team-specific threads)
- `business_unit_id` (uuid, for BU-specific threads)
- `is_system_generated` (boolean, default false)

RLS Policy Updates:
- Team members see threads for their team or global threads
- Team Leaders can create manual threads for their team
- Admins can create global threads

**Auto-Generation Triggers:**

1. **Metrics Import Trigger** - When `metrics_import_history` INSERT:
   - Create announcement: "Metrics Dashboard Updated - {file_name}"
   - Category: 'info'
   - Team scope: All

2. **Knowledge Article Trigger** - When `knowledge_articles` INSERT with `is_published=true`:
   - Create announcement: "New Knowledge Article: {title}"
   - Category: 'new'
   - Include article link in content

3. **Game Plan Trigger** - When `daily_game_plans` INSERT:
   - Create announcement: "Daily Plan Set for {target_user_name}"
   - Category: 'info'
   - Visible to target user and their supervisors

**Component Updates:**

1. **`AnnouncementsPanel.tsx`** Updates:
   - Add category icons for new thread types
   - Show source link for system-generated threads
   - Add "Post Update" button for TL+ roles
   - Filter by team if user is not management

2. **`CreateThreadDialog.tsx`** - New component
   - Text input for title and content
   - Category selector (urgent, info, new)
   - Team selector (for managers with multiple teams)
   - Preview before posting

**Dashboard.tsx Updates:**
- Fetch announcements filtered by user's team_id or global
- Include author name from profiles
- Show thread type badge

---

## Part 5: Task Time Tracking & Conformance

### Current State
- Basic task completion tracking
- Conformance shows completed/total count
- No time-based tracking
- No auto-rollover of incomplete tasks

### New Implementation

**Database Changes:**
Create `task_productivity_metrics` table:
- `id` (uuid, primary key)
- `user_id` (uuid)
- `metric_date` (date)
- `tasks_planned` (integer)
- `tasks_completed` (integer)
- `tasks_on_time` (integer)
- `tasks_overdue` (integer)
- `tasks_rolled_over` (integer)
- `total_estimated_minutes` (integer)
- `total_actual_minutes` (integer)
- `productivity_score` (numeric, calculated)
- `created_at` (timestamp)

**Edge Function: `process-daily-tasks`** (Scheduled via cron)
- Runs at end of workday (e.g., 6 PM)
- For each user with active game plan:
  1. Mark incomplete tasks as 'rolled_over'
  2. Calculate productivity metrics
  3. Insert into `task_productivity_metrics`
  4. Create next day's plan with rolled tasks

**Task Status Updates:**
When a task is marked complete in the UI:
- Record `completed_at` timestamp
- Calculate `actual_duration` = `completed_at - actual_start_time`
- Mark `is_overdue` = `completed_at > scheduled_time + estimated_duration`

**Conformance Dashboard Updates:**
Add new section "Productivity Metrics":
- On-time completion rate
- Average task duration vs. estimated
- Rolled-over tasks count
- Weekly/Monthly productivity trend chart

**Planner.tsx Updates:**
Add task interaction tracking:
- "Start Task" button sets `actual_start_time`
- "Complete Task" calculates duration
- Visual indicator for overdue tasks (red highlight)
- Show estimated duration next to each task

---

## Technical Implementation Summary

### Files to Create
1. `src/components/home/RecentInteractionsCard.tsx`
2. `src/components/planner/AIPlannerChat.tsx`
3. `src/components/planner/TargetUserSelector.tsx`
4. `src/components/planner/TaskTimeScheduler.tsx`
5. `src/components/planner/DayTimelineView.tsx`
6. `src/components/home/CreateThreadDialog.tsx`
7. `supabase/functions/ai-generate-plan/index.ts`
8. `supabase/functions/process-daily-tasks/index.ts`

### Files to Modify
1. `src/pages/Dashboard.tsx` - Integrate new interaction tracking and task source
2. `src/components/home/ActiveTaskCard.tsx` - Add time display and task type
3. `src/components/home/AnnouncementsPanel.tsx` - Add thread creation and filtering
4. `src/pages/Planner.tsx` - Add AI chat, target user selector, time scheduling
5. `src/components/dashboard/ConformanceDashboard.tsx` - Add productivity metrics

### Database Migrations
1. Create `customer_interactions` table with triggers
2. Add time tracking columns to `game_plan_tasks`
3. Add thread columns to `announcements`
4. Create `task_productivity_metrics` table
5. Create auto-generation triggers for announcements

### Edge Functions
1. `ai-generate-plan` - Parse natural language to structured tasks
2. `process-daily-tasks` - End-of-day task rollover and metrics calculation

---

## Role-Based Access Summary

| Feature | Agent | Senior/Coach | Team Leader | Admin |
|---------|-------|--------------|-------------|-------|
| View Interactions | Own | Own | Team | All |
| View Active Task | Own | Own | Team | All |
| Generate Plan (AI) | Self only | Self only | For team | Any user |
| Target User Selector | Hidden | Hidden | Visible | Visible |
| Post Manual Thread | No | No | Yes (team) | Yes (global) |
| View Thread | Team | Team | Team | All |
| View Productivity | Own | Small team | Team | All |

---

## Implementation Order
1. Database migrations for all new tables and columns
2. `customer_interactions` table + triggers
3. Dashboard updates for interactions and active task
4. Announcement enhancements + auto-triggers
5. Planner AI chat interface
6. Task time scheduling UI
7. Productivity metrics and conformance updates
8. Edge functions for AI parsing and daily processing
