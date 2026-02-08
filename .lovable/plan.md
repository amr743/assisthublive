

# Add Edit and Delete for Planner Tasks

## Overview

Add the ability for Senior Agents, Team Leaders, and Admins to edit and delete tasks and plans in the Planner page. Currently, tasks can only be created, started, and completed -- there is no way to modify or remove them.

## What Changes

- Each task card in "My Plan" and "Team Plans" will show Edit (pencil) and Delete (trash) buttons for authorized roles
- Editing opens a dialog to change the task title, description, type, time, and duration
- Deleting a task shows a confirmation dialog before removing it
- Team Leaders and Admins can also delete an entire daily plan (all tasks) for a team member from the Team Plans tab
- Agents and Trainees can only edit/delete their own manually-created tasks (not locked/published ones)

## Who Can Edit/Delete

| Role | Own Tasks | Team Member Tasks | Delete Entire Plan |
|------|-----------|-------------------|-------------------|
| Agent / Trainee | Own manual tasks only | No | No |
| Senior Agent | Own tasks + small team tasks | Yes (small team) | Yes (small team) |
| Team Leader | Own tasks + team tasks | Yes (team) | Yes (team) |
| Admin | All tasks | All | All |

Locked tasks (auto-generated follow-ups) cannot be deleted by agents but can be deleted by Senior Agents, Team Leaders, and Admins.

## Database Changes

A new migration is needed to add a DELETE policy on the `daily_game_plans` table, since currently no role can delete plans:

```sql
-- Allow admins to delete daily game plans
CREATE POLICY "Admin can delete daily_game_plans"
  ON public.daily_game_plans FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Allow management hierarchy to delete plans for their members
CREATE POLICY "Management can delete plans in hierarchy"
  ON public.daily_game_plans FOR DELETE
  USING (user_id IN (SELECT get_hierarchy_members(auth.uid())));
```

The existing `game_plan_tasks` RLS already supports:
- Admin DELETE via the existing "Admin can delete game_plan_tasks" policy
- Management ALL via the "Management can manage all tasks in hierarchy" policy
- Users UPDATE their own tasks via "Users can update their own tasks"

A new policy is needed so agents can delete their own non-locked tasks:

```sql
-- Allow users to delete their own tasks
CREATE POLICY "Users can delete their own tasks"
  ON public.game_plan_tasks FOR DELETE
  USING (auth.uid() = user_id);
```

## Technical Details

### File: `src/pages/Planner.tsx`

1. **Add state for edit/delete dialogs**:
   - `editingTask`: holds the task being edited (or null)
   - `showEditDialog`: boolean
   - `deletingTaskId`: task ID pending deletion confirmation
   - `showDeleteConfirm`: boolean
   - `deletingPlanMember`: member whose entire plan is being deleted

2. **Add `handleTaskEdit` function**:
   - Updates the task in `game_plan_tasks` via Supabase
   - Refreshes the plan after save
   - Logs the action via `useAuditLog`

3. **Add `handleTaskDelete` function**:
   - Deletes from `game_plan_tasks` by task ID
   - Shows confirmation toast
   - Refreshes plan after delete
   - Logs the action

4. **Add `handleDeleteEntirePlan` function** (Team Plans tab):
   - Deletes all `game_plan_tasks` where `plan_id` matches
   - Deletes the `daily_game_plans` record
   - Refreshes team plans
   - Logs the action

5. **Update `renderTaskCard` function**:
   - Add Edit (Pencil icon) and Delete (Trash2 icon) buttons next to existing Start/Complete buttons
   - Show based on role permissions:
     - If `readonly` is false (own plan): show for all roles on own manual tasks; show for senior_agent/team_leader/admin on all tasks
     - If `readonly` is true (team view): show for senior_agent/team_leader/admin only
   - Locked tasks show delete only for management roles
   - Completed tasks show delete but not edit

6. **Add Edit Task Dialog**:
   - Pre-fills with current task values (title, description, type, time, duration)
   - Save button calls `handleTaskEdit`
   - Reuses the same form layout as "Add Task" dialog

7. **Add Delete Confirmation Dialog**:
   - Shows task title being deleted
   - "Delete" and "Cancel" buttons
   - Red destructive styling

8. **Update Team Plans section**:
   - Add a "Delete Plan" button (Trash2 icon) next to "Create Plan" and "AI" buttons for each team member who has tasks
   - Only visible for roles with `canPublish` permission
   - Triggers `handleDeleteEntirePlan` with confirmation

### File changes summary

| File | Change |
|------|--------|
| `src/pages/Planner.tsx` | Add edit/delete task handlers, edit dialog, delete confirmation dialog, update renderTaskCard with action buttons, add "Delete Plan" to team member rows |
| SQL Migration | Add DELETE policies for `daily_game_plans` and `game_plan_tasks` |

## User Experience After This Change

- In "My Plan" tab: each task card shows small Edit and Delete icons on the right side
- Clicking Edit opens a dialog pre-filled with the task details; user modifies and saves
- Clicking Delete shows a confirmation: "Delete task 'Lead Work - Pool 0'?" with Cancel/Delete buttons
- In "Team Plans" tab: expanded task cards for team members also show Edit/Delete for authorized roles
- Each team member row shows a "Delete Plan" button (trash icon) next to "Create Plan" to wipe all tasks for that day
- All operations are logged to audit history
