

# Fix and Enhance the Planner Tab

## Overview

The Planner tab has several bugs preventing it from working correctly, and needs enhancements to fully support the intended workflow: team leaders and upper management creating and publishing plans to agents, agents viewing their own daily workflow, follow-ups reflecting in the calendar, and expanded task categories beyond just lead work.

## Current Issues Identified

1. **Critical Bug -- CRM Name Resolution Fails**: Both `generate-game-plan` and `publish-team-plan` edge functions query `profiles` using `.eq('id', userId)` but the profiles table uses `user_id` as the auth identifier. The `id` column is a separate internal UUID. This means pool-based lead breakdowns silently return no data.

2. **Agents Cannot Create Their Own Plans**: The "My Game Plan" tab for agents only shows a message saying "Your team leader will assign your daily tasks" with no self-service option. Agents and senior agents should be able to create their own tasks manually.

3. **Limited Task Categories**: Currently only 5 types exist (lead_work, follow_up, ticket, coaching, manual). The business needs more categories like call monitoring, learning reports, meetings, and breaks.

4. **No AI Generate in Team Plans Tab**: The AI Generate button is only available in the top header. The Team Plans tab needs its own integrated AI generation flow that targets selected team members directly.

5. **Follow-Ups Not Reflected in Calendar**: Customer follow-ups booked in customer profiles should appear as locked tasks in the Calendar tab, but the calendar only shows tasks from the current plan -- it does not independently query `follow_up_schedules`.

6. **Team Plans Tab Missing Create-for-Individual**: Team leaders cannot click on a specific agent in the team list and generate a plan for that individual directly from the team plans view.

## What Will Change

### For Agents (My Daily Workflow)
- A new "Add Task" button to manually add individual tasks to their own plan
- Tasks published by their team leader appear automatically and are marked as "Published"
- Follow-ups from their customer profiles appear as locked calendar entries
- Expanded task type selection when creating manual tasks

### For Team Leaders (Planner)
- **My Game Plan**: Can create their own plan via Manual or AI Generate (their BLM can also publish to them)
- **Team Plans**: See all agents in the team with progress bars, plus a "Create Plan" button per agent and "AI Generate for Team" button
- AI Generate within Team Plans targets selected team members
- Can select entire team or specific agents when publishing

### For Senior Agents
- Same as Team Leader but scoped to their small team only
- My Game Plan shows their own daily tasks

### For BLMs (Emma/Sophie)
- Can create plans for team leaders (like Amr Wael) via Team Plans
- Full visibility into all team progress

## Technical Plan

### 1. Fix Edge Function Bugs

**File: `supabase/functions/generate-game-plan/index.ts`**
- Line ~99: Change `.eq('id', userId)` to `.eq('user_id', userId)` in `resolveCrmName()`

**File: `supabase/functions/publish-team-plan/index.ts`**
- Line ~348: Change `.eq('id', targetUserId)` to `.eq('user_id', targetUserId)` in the CRM name lookup

### 2. Expand Task Categories

**File: `supabase/functions/ai-generate-plan/index.ts`**
- Add new task types to the system prompt and function schema: `monitoring`, `learning_report`, `meeting`, `break`
- Update the guidelines to map keywords like "monitor calls" to `monitoring`, "learning report" to `learning_report`, etc.

**File: `src/pages/Planner.tsx`**
- Add new task type colors for `monitoring`, `learning_report`, `meeting`, `break`
- Update `taskTypeColors` mapping

**File: `src/components/home/ActiveTaskCard.tsx`**
- Add the new task type colors to `taskTypeColors`

**File: `src/components/planner/PlannerCalendar.tsx`**
- Add new TASK_COLORS entries for the expanded types

### 3. Enable Agent Self-Service Task Creation

**File: `src/pages/Planner.tsx`**
- Remove the restriction that hides the "Add Task" button from agents
- Add a lightweight "Add Task" dialog (not the full plan generator) in the My Game Plan tab that lets agents create single manual tasks with: title, description, task type (dropdown of all categories), scheduled time, and duration
- When an agent adds a task and no daily plan exists yet, auto-create the `daily_game_plans` record with `created_by = user_id` and insert the task
- Keep the existing "Your team leader will assign your daily tasks" message but alongside an "Add My Own Task" button

### 4. Add AI Generate to Team Plans Tab

**File: `src/pages/Planner.tsx`**
- Add an "AI Generate for Team" button inside the Team Plans tab header (next to "Publish Plans")
- This opens the existing `AIPlannerChat` dialog but pre-configured to target the selected agent
- Add a "Create Plan" action button on each team member row that opens the AI planner for that specific agent
- Add a "Manual Plan" action on each team member row for individual plan creation

### 5. Integrate Follow-Ups into Calendar

**File: `src/components/planner/PlannerCalendar.tsx` and `src/pages/Planner.tsx`**
- When the Calendar tab is active, independently fetch `follow_up_schedules` for the selected date for the current user
- Merge follow-up entries with existing plan tasks, marking them with `is_locked: true` and `source_type: 'follow_up'`
- Display these as green-colored locked entries in the time grid
- Also fetch customer recurring follow-ups (from `customers.follow_up_day`) matching the selected day-of-week

### 6. Improve Team Plans View with Per-Agent Actions

**File: `src/pages/Planner.tsx`**
- Add action buttons to each team member card in the team plans view:
  - "AI Generate" -- opens AI planner targeting that agent
  - "Manual Create" -- opens manual plan dialog targeting that agent  
- After generating/publishing, auto-refresh the team plans list
- Add a filter/search to quickly find specific agents in large teams

### 7. Connect Published Plans to Dashboard

The Dashboard already fetches from `game_plan_tasks` for the active task card, so published plans will automatically appear once the edge function bugs are fixed. No additional code changes needed here -- the fix in step 1 ensures plans are created with proper task data.

### File Change Summary

| File | Change Type | Description |
|------|-------------|-------------|
| `supabase/functions/generate-game-plan/index.ts` | Bug fix | Fix `.eq('id')` to `.eq('user_id')` |
| `supabase/functions/publish-team-plan/index.ts` | Bug fix | Fix `.eq('id')` to `.eq('user_id')` |
| `supabase/functions/ai-generate-plan/index.ts` | Enhancement | Add 4 new task type categories to AI prompt and function schema |
| `src/pages/Planner.tsx` | Major rewrite | Add agent self-service, per-agent team actions, follow-up calendar integration, expanded task types |
| `src/components/planner/PlannerCalendar.tsx` | Enhancement | Add follow-up schedule fetching and new task type colors |
| `src/components/home/ActiveTaskCard.tsx` | Enhancement | Add new task type color mappings |

### No Database Changes Required

All the needed tables and columns already exist (`daily_game_plans`, `game_plan_tasks`, `follow_up_schedules`, `customers`). The `task_type` column in `game_plan_tasks` is a plain text field, so new categories work without schema changes.

